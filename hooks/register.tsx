import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Cal, Group, Lim, Limits, Totals, Week } from '../types'
import {
  addUsage, emptyTotals, fmtCap, fmtCost, fmtReset, fmtTokens, GROUPS, groupOf, levelColor, MAX_POINTS, MIN_POINTS, nextPoint,
  perPctOf, plus, scanJsonl, sumCost, WARN, windowStarts,
} from './usage'
import { confirmSend, mejorar, track, volver } from './mejorar'

const PANE = 'uso-tokens'
// mejorar-prompt: same refs as in mejorar.ts (the state scan wants each file's atoms declared in it).
const hasText = atom({ plugin: 'equipo-modelos', key: 'mejorarHasText' } as const, false)
const isBusy = atom({ plugin: 'equipo-modelos', key: 'mejorarIsBusy' } as const, false)
const original = atom({ plugin: 'equipo-modelos', key: 'mejorarOriginal' } as const, null)
const CHUNK = 3 * 1024 * 1024 // under fs.read's 4 MiB cap
// Change the tag when the stored fields change.
const live = atom({ plugin: 'equipo-modelos', key: 'live' } as const, emptyTotals(), { shape: 'live-1' })
const emptyWeek = (): Week => ({
  base: emptyTotals(), liveAtRefresh: emptyTotals(), five: 0, scanKey: '', at: '', isBusy: false, error: '',
})
const week = atom({ plugin: 'equipo-modelos', key: 'week' } as const, emptyWeek(), { shape: 'week-2' })
const emptyLimits = (): Limits => ({ five: null, seven: null, warned: {}, last: {}, perPct: {} })
const limits = atom({ plugin: 'equipo-modelos', key: 'limits' } as const, emptyLimits(), { shape: 'limits-2' })
// resets rounded to the minute: the reported time can wobble by seconds
const minute = (r?: string) => (r ? Math.round(Date.parse(r) / 60_000) : '')
const keyOf = (l: Limits) => `${minute(l.five?.resetsAt)}|${minute(l.seven?.resetsAt)}`

const view = atom({ plugin: 'equipo-modelos', key: 'view' } as const, { agents: false, products: false }, { shape: 'view-1' })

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
  // mejorar-prompt (D-28): track whether the draft has text, and draw the «✨ Mejorar» row above the prompt.
  on('prompt.edit', async ($, e, next) => {
    const box = await next(e)
    await track($, box.text)

    return box
  })

  on('prompt.change', async ($, e, next) => {
    await track($, e.text)

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (await confirmSend($, e)) return next(e)

    // The box was emptied by the submit: put the text back, or hand it over in the notice if that fails.
    const { isFilled } = await $.prompt.fill({ text: e.text, mode: 'replace' })
    const images = e.attachments?.length ? ' Vuelve a adjuntar las imágenes.' : ''

    return { drop: (isFilled ? 'No enviado: tu texto sigue en la caja.' : `No enviado. Tu texto: ${e.text}`) + images }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || !(await read($, hasText))) return next(e)

    const { Box, Button } = $.ui.resolve(e)
    const busy = await read($, isBusy)

    return (
      <Box>
        <Button key="mejorar" label={busy ? 'Mejorando…' : '✨ Mejorar'} onPress={() => mejorar($)} />
        {(await read($, original)) !== null && <Button key="volver" label="↩ Volver a mi texto" onPress={() => volver($)} />}
      </Box>
    )
  })

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'tokens', description: 'Show the token usage pane' })
    await update($, live, () => emptyTotals())
    await update($, week, () => emptyWeek())
    await update($, view, () => ({ agents: false, products: false }))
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
    const open = await read($, view)
    const lim = await read($, limits)
    const now = Date.now()
    const cols = Math.max(10, (e.props.bodyColumns ?? 40) - 2)

    const perOf = (win: Lim | null) => (win === lim.five ? lim.perPct.five_hour : lim.perPct.seven_day)?.v ?? 0
    const cap = (spent: number, win: Lim) => fmtCap(spent, win.pct, perOf(win))

    // "te queda": the bar is clipped to 0-100 (the API can report 0 or more than 100 around a reset)
    const meter = (id: 's' | 'w', label: string, spent: number, win: Lim | null, resetText: string) => {
      if (!win) {
        return (
          <Box key={`${id}-meter`} flexDirection="column" marginBottom={1}>
            <Text bold>{label}</Text>
            <Text dimColor>límite no disponible</Text>
          </Box>
        )
      }
      const pct = Math.min(100, Math.max(0, win.pct))
      const used = Math.round((cols * pct) / 100)
      const hot = pct >= WARN ? 'red' : undefined
      return (
        // the meter shares a hover group with its cap line (a keyed Box drawn hidden cannot be a scope itself)
        <Box key={`${id}-meter`} flexDirection="column" marginBottom={1} hover={{ scope: `${id}-hv` }}>
          <Box flexDirection="row" justifyContent="space-between" width={cols}>
            <Text bold color={hot}>{label}</Text>
            <Text color={hot}>te queda {Math.round(100 - pct)} %</Text>
          </Box>
          {/* the free part is the track's own colour: "░" text is wider than a cell in the desktop app and wraps */}
          <Box key={`${id}-track`} flexDirection="row" width={cols} height={2} backgroundColor="gray">
            {used > 0 && <Box key={`${id}-used`} width={used} backgroundColor={levelColor(pct)} />}
          </Box>
          {resetText !== '' && <Text dimColor>{resetText}</Text>}
          {cap(spent, win) !== '' && (
            <Box key={`${id}-cap`} display="none" hover={{ display: 'flex', scope: `${id}-hv` }}>
              <Text dimColor>{cap(spent, win)}</Text>
            </Box>
          )}
        </Box>
      )
    }

    // per-agent rows of one window; `other`: spend of other sessions
    const agentRows = (id: string, t: Totals, other = 0) => {
      const total = sumCost(t)
      return (
      <Box flexDirection="column" marginBottom={1}>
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
        {meter('s', 'Sesión', sumCost(liveNow) + (lim.five ? otherFive : 0), lim.five, lim.five?.resetsAt ? `se reinicia en ${fmtReset(lim.five.resetsAt, now)}` : '')}
        {meter('w', 'Semana', sumCost(weekT), lim.seven, day ? `se reinicia el ${day}` : '')}
        <Box flexDirection="row" flexWrap="wrap">
          <Button key="toggle-agents" label={open.agents ? '▾ Por agente' : '▸ Por agente'} onPress={() => update($, view, v => ({ ...v, agents: !v.agents }))} />
          {lim.seven && (
            <Button key="toggle-products" label={open.products ? '▾ Por producto' : '▸ Por producto'} onPress={() => update($, view, v => ({ ...v, products: !v.products }))} />
          )}
          <Button key="refresh" label={w.isBusy ? 'Actualizando…' : '↻ Actualizar'} onPress={() => later($)} />
        </Box>
        {open.agents && (
          <Box flexDirection="column">
            <Text bold>Sesión</Text>
            {agentRows('s', liveNow, lim.five ? otherFive : 0)}
            <Text bold>Semana</Text>
            {agentRows('w', weekT)}
          </Box>
        )}
        {lim.seven && open.products && (
          <Box flexDirection="column" marginBottom={1}>
            {product('pa', 'Cuenta (total)', account, 'cyan')}
            {product('pc', 'Claude Code (este PC) ≈', cc, 'magenta')}
            {product('pr', 'Resto ≈ (chats, Cowork, otros dispositivos)', rest, 'white')}
            {cc === null && <Text dimColor>se calcula comparando lo que gasta Claude Code con lo que sube tu % semanal</Text>}
          </Box>
        )}
        {w.error !== '' && <Text color="red">{w.error}</Text>}
      </Box>
    )
  })
}
