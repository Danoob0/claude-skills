import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Cal, Group, Lim, Limits, Totals, Week } from '../types'
import {
  addUsage, emptyTotals, fmtCap, fmtCost, fmtReset, fmtTokens, GROUPS, groupOf, MAX_POINTS, MIN_POINTS, nextPoint,
  perPctOf, plus, scanJsonl, sumCost, widths, windowStarts,
} from './usage'

const PANE = 'uso-tokens'
const CHUNK = 3 * 1024 * 1024 // under fs.read's 4 MiB cap
// Change the tag when the stored fields change.
const live = atom({ plugin: 'equipo-modelos', key: 'live' } as const, emptyTotals(), { shape: 'live-1' })
const emptyWeek = (): Week => ({
  base: emptyTotals(), liveAtRefresh: emptyTotals(), five: 0, scanKey: '', at: '', isBusy: false, error: '',
})
const week = atom({ plugin: 'equipo-modelos', key: 'week' } as const, emptyWeek(), { shape: 'week-2' })
const emptyLimits = (): Limits => ({ five: null, seven: null, warned: {}, last: {}, perPct: {} })
const limits = atom({ plugin: 'equipo-modelos', key: 'limits' } as const, emptyLimits(), { shape: 'limits-2' })
const WARN = 80
// resets rounded to the minute: the reported time can wobble by seconds
const minute = (r?: string) => (r ? Math.round(Date.parse(r) / 60_000) : '')
const keyOf = (l: Limits) => `${minute(l.five?.resetsAt)}|${minute(l.seven?.resetsAt)}`

const COLORS: Record<Group, string> = {
  principal: 'magenta', explorador: 'green', implementador: 'blue', revisor: 'yellow', otros: 'gray',
}

async function homeOf($: EngineInterface): Promise<string> {
  const dir = await $.env.get('CLAUDE_CONFIG_DIR')
  if (dir) return dir
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
  return `${home}/.claude`
}

/** Sums every session and subagent transcript under projects/ since `since`, and the spend since `since5` on the side. */
async function scanWeek($: EngineInterface, since: number, since5: number): Promise<{ out: Totals; five: number }> {
  const out = emptyTotals()
  const win = { since: since5, cost: 0 }
  const seen = new Set<string>()
  // the live session is counted by the live totals: its files stay out of "otras sesiones"
  const sid = await $.session.id().catch(() => '')

  const walk = async (dir: string, depth: number): Promise<void> => {
    const entries = await $.fs.list(dir).catch(() => [])
    for (const e of entries) {
      const path = `${dir}/${e.name}`
      if (e.kind === 'dir') {
        if (depth < 4) await walk(path, depth + 1)
        continue
      }
      if (e.kind !== 'file' || !e.name.endsWith('.jsonl') || e.mtimeMs < since) continue
      const mine = sid !== '' && (e.name === `${sid}.jsonl` || (e.name.startsWith('agent-') && path.includes(`/${sid}/subagents/`)))
      const w = mine ? undefined : win
      let group: Group = 'principal'
      if (/^agent-.*\.jsonl$/.test(e.name)) {
        const meta = await $.fs.read(path.replace(/\.jsonl$/, '.meta.json')).catch(() => '')
        try {
          group = groupOf(JSON.parse(meta as string).agentType ?? 'unknown')
        } catch {
          group = 'otros'
        }
      }
      // a line cut by a chunk edge is carried into the next chunk; each chunk is scanned and dropped
      // shortcut: a multi-byte character cut at a chunk edge becomes U+FFFD, harmless for counting
      let carry = ''
      for (let off = 0; off < e.size; off += CHUNK) {
        const part = (await $.fs.read(path, { offset: off, length: CHUNK })) as string
        const text = carry + part
        const cut = text.lastIndexOf('\n') + 1
        carry = text.slice(cut)
        scanJsonl(text.slice(0, cut), group, since, seen, out, w)
      }
      scanJsonl(carry, group, since, seen, out, w)
    }
  }
  await walk(`${await homeOf($)}/projects`, 0)
  return { out, five: win.cost }
}
/** Reads the rate-limit windows, toasts once per window and reset at 80 %, and returns them. */
// the atom a concurrent hook reads can be stale; the serialized chain keeps the latest value here (a mod reload resets it)
let known: Limits | undefined
let limitsChain: Promise<unknown> = Promise.resolve()
// serialized: overlapping calls would each read the atom/store before either writes and duplicate points or toasts
function readLimits($: EngineInterface): Promise<Limits> {
  const run = limitsChain.then(() => readLimitsImpl($))
  limitsChain = run.catch(() => {})
  return run
}

/** Reads the rate-limit windows, toasts once per window and reset at 80 %, and returns them. */
async function readLimitsImpl($: EngineInterface): Promise<Limits> {
  let rl: { kind: string; percentUsed: number; resetsAt?: string }[] = []
  try {
    rl = (await $.session.usage()).rateLimits
  } catch {
    // no reading: the pane falls back to rolling windows
  }
  const pick = (kind: string): Lim | null => {
    const r = rl.find(x => x.kind === kind)
    return r ? { pct: r.percentUsed, resetsAt: r.resetsAt ?? '' } : null
  }
  const five = pick('five_hour')
  const seven = pick('seven_day')
  const fire: string[] = []
  const name = { five_hour: 'de 5 h', seven_day: 'semanal' }
  const prev = known ?? await read($, limits)
  const warned = { ...prev.warned }
  const last = { ...prev.last }
  const perPct = { ...prev.perPct }
  const cost = sumCost(await read($, live))
  for (const [kind, w] of [['five_hour', five], ['seven_day', seven]] as const) {
    if (w && w.pct >= WARN && warned[kind] !== (w.resetsAt || 'n/a')) {
      warned[kind] = w.resetsAt || 'n/a'
      fire.push(`Has usado el ${w.pct} % del límite ${name[kind]}`)
    }
  }
  // calibration: dollars Claude Code spent here per 1 % the account % rose, kept in the store across sessions
  for (const [kind, w] of [['five_hour', five], ['seven_day', seven]] as const) {
    if (!w) continue
    const step = nextPoint(last[kind], { pct: w.pct, resetsAt: w.resetsAt, cost })
    last[kind] = step.last
    if (!step.point) continue
    try {
      const old = ((await $.store.get(`cal-${kind}`)) as Cal[] | undefined) ?? []
      const pts = [...old, step.point].slice(-MAX_POINTS)
      await $.store.set(`cal-${kind}`, pts)
      perPct[kind] = { v: perPctOf(pts), n: pts.length }
    } catch {
      // no store: the reading just does not calibrate
    }
  }
  // decided before writing: a retried write cannot repeat the toast
  const next = await update($, limits, () => ({ five, seven, warned, last, perPct }))
  known = next
  for (const text of fire) $.ui.toast(text)
  return next
}

/** Loads the stored calibration points into the limits atom and drops the baselines of a past session. */
async function loadCal($: EngineInterface): Promise<void> {
  const perPct: Limits['perPct'] = {}
  for (const kind of ['five_hour', 'seven_day']) {
    try {
      const pts = ((await $.store.get(`cal-${kind}`)) as Cal[] | undefined) ?? []
      perPct[kind] = { v: perPctOf(pts), n: pts.length }
    } catch {
      // nothing stored
    }
  }
  await update($, limits, l => ({ ...l, last: {}, perPct }))
  known = undefined
}

// a window rolled over since the last scan: rescan
async function syncLimits($: EngineInterface): Promise<void> {
  try {
    const l = await readLimits($)
    const w = await read($, week)
    if (w.at !== '' && !w.isBusy && keyOf(l) !== w.scanKey) later($)
  } catch {
    // the hook must still reach next(e)
  }
}

// Work that outlives the hook goes on a timer; a failure is already shown in the pane.
const later = ($: EngineInterface) => {
  $.clock.after(0, () => {
    refresh($).catch(() => {})
  })
}

async function refresh($: EngineInterface): Promise<void> {
  if ((await read($, week)).isBusy) return
  await update($, week, w => ({ ...w, isBusy: true, error: '' }))
  const atStart = await read($, live)
  try {
    const lim = await readLimits($)
    const st = windowStarts(lim, Date.now())
    const { out, five } = await scanWeek($, st.seven, st.five)
    await update($, week, () => ({
      base: out, liveAtRefresh: atStart, five, scanKey: keyOf(lim), at: new Date().toISOString(),
      isBusy: false, error: '',
    }))
  } catch (err) {
    await update($, week, w => ({ ...w, isBusy: false, error: String(err) }))
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'tokens', description: 'Show the token usage pane' })
    await update($, live, () => emptyTotals())
    await update($, week, () => emptyWeek())
    await loadCal($)
    await readLimits($)
    $.ui.open({ id: PANE, title: 'Uso de tokens' }).catch(() => {})
    later($)

    return next(e)
  })

  on('command.run', { command: 'tokens' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Uso de tokens' })

    return { text: 'Token usage pane opened.' }
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) await syncLimits($)

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.usage) {
      const u = e.usage
      let type: string | undefined
      if (e.agentId) {
        try {
          type = (await $.agent.list()).find(a => a.id === e.agentId)?.type ?? 'unknown'
        } catch {
          type = 'unknown' // the turn still counts, under "otros"
        }
      }
      const group = groupOf(type)
      await update($, live, t => {
        const copy = plus(t, emptyTotals())
        addUsage(copy[group], u.model, u, '5m')
        return copy
      })
    }
    await syncLimits($)

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const liveNow = await read($, live)
    const w = await read($, week)
    const lim = await read($, limits)
    const now = Date.now()
    const cols = Math.max(10, (e.props.bodyColumns ?? 40) - 2)

    const perOf = (win: Lim | null) => (win === lim.five ? lim.perPct.five_hour : lim.perPct.seven_day)?.v ?? 0
    const cap = (spent: number, win: Lim) => fmtCap(spent, win.pct, perOf(win))

    // `win`: the limit window the bar is measured against (bar = 100 % of it); `other`: spend of other sessions
    const bar = (id: string, label: string, t: Totals, win: Lim | null, other = 0) => {
      const shown = GROUPS.filter(k => t[k].cost > 0)
      const total = sumCost(t)
      const alert = !!win && win.pct >= WARN
      const hot = alert ? 'red' : undefined
      const ws = win
        ? widths(shown.map(k => t[k].cost), other, win.pct)
        : (() => {
            const share = (cost: number) => Math.max(1, Math.floor((cost / total) * 100))
            return [...shown.map((k, i) => (i === shown.length - 1 ? Math.max(1, 100 - shown.slice(0, i).reduce((n, j) => n + share(t[j].cost), 0)) : share(t[k].cost))), 0]
          })()
      return (
        <Box flexDirection="column" marginBottom={1}>
          <Text bold color={hot}>{label}</Text>
          <Box flexDirection="row" width={cols} height={1}>
            {shown.map((k, i) => (ws[i] ?? 0) > 0 && <Box key={`${id}-bar-${k}`} width={`${ws[i]}%`} backgroundColor={COLORS[k]} />)}
            {(ws[shown.length] ?? 0) > 0 && <Box key={`${id}-bar-other`} width={`${ws[shown.length]}%`} backgroundColor="white" />}
            {total === 0 && other === 0 && <Text dimColor>no data</Text>}
          </Box>
          {win ? (
            <Text color={hot}>
              {win.pct} % usado{cap(total + other, win) && ` · ${cap(total + other, win)}`}
              {win.resetsAt && ` · se reinicia en ${fmtReset(win.resetsAt, now)}`}
            </Text>
          ) : (
            <Text dimColor>límite no disponible</Text>
          )}
          {other > 0 && (
            <Text>
              <Text color="white">■ </Text>
              otras sesiones {fmtCost({ ...t.otros, cost: other, approx: false })}
            </Text>
          )}
          {GROUPS.map(k => {
            const g = t[k]
            const pct = total === 0 ? 0 : Math.round((g.cost / total) * 100)
            return (
              // hovering a row reveals the tokens of the group
              <Box key={`${id}-${k}`} flexDirection="column">
                <Text>
                  <Text color={COLORS[k]}>■ </Text>
                  {k} {fmtCost(g)} {pct}%
                </Text>
                <Box display="none" hover={{ display: 'flex' }}>
                  <Text dimColor>
                    {'  '}in {fmtTokens(g.input)} · out {fmtTokens(g.output)} · cache w {fmtTokens(g.cacheWrite)} · r {fmtTokens(g.cacheRead)}
                  </Text>
                </Box>
              </Box>
            )
          })}
        </Box>
      )
    }

    const day = lim.seven?.resetsAt
      ? new Date(lim.seven.resetsAt).toLocaleString('es-ES', { weekday: 'long', hour: '2-digit', minute: '2-digit' })
      : ''
    const otherFive = w.five
    const weekT = plus(w.base, liveNow, w.liveAtRefresh)

    // one product's share of the weekly limit, a plain bar against 100 %; pct null = still calibrating
    const product = (id: string, label: string, pct: number | null, color: string) => {
      const alert = pct !== null && pct >= WARN
      const hot = alert ? 'red' : undefined
      return (
        <Box flexDirection="column">
          <Text bold color={hot}>{label}</Text>
          {pct === null ? (
            <Text dimColor>calibrando…</Text>
          ) : (
            <Box flexDirection="column">
              <Box flexDirection="row" width={cols} height={1}>
                {pct > 0 && <Box key={`${id}-bar`} width={`${Math.min(100, Math.max(1, Math.round(pct)))}%`} backgroundColor={color} />}
              </Box>
              <Text color={hot}>{Math.round(pct * 10) / 10} % del tope semanal</Text>
            </Box>
          )}
        </Box>
      )
    }
    const cal = lim.perPct.seven_day
    const v = cal && cal.n >= MIN_POINTS ? cal.v : 0
    const account = lim.seven?.pct ?? 0
    const cc = v > 0 ? sumCost(weekT) / v : null
    const rest = cc === null ? null : Math.max(0, account - cc)

    return (
      <Box flexDirection="column">
        {bar('s', 'Sesión actual', liveNow, lim.five, lim.five ? otherFive : 0)}
        {bar('w', day ? `Semana (se reinicia el ${day})` : 'Últimos 7 días', plus(w.base, liveNow, w.liveAtRefresh), lim.seven)}
        {lim.seven && (
          <Box flexDirection="column" marginBottom={1}>
            <Text bold>Límite semanal por producto</Text>
            {product('pa', 'Cuenta (total)', account, 'cyan')}
            {product('pc', 'Claude Code (este PC) ≈', cc, 'magenta')}
            {product('pr', 'Resto ≈ (chats, Cowork, otros dispositivos)', rest, 'white')}
            {cc === null && <Text dimColor>se calcula comparando lo que gasta Claude Code con lo que sube tu % semanal</Text>}
          </Box>
        )}
        <Button key="refresh" label={w.isBusy ? 'Actualizando…' : 'Actualizar'} onPress={() => later($)} />
        {w.error !== '' && <Text color="red">{w.error}</Text>}
      </Box>
    )
  })
}
