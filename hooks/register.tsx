import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Group, Totals, Week } from '../types'
import { addUsage, emptyTotals, fmtCost, fmtTokens, GROUPS, groupOf, plus, scanJsonl } from './usage'

const PANE = 'uso-tokens'
const DAY = 86_400_000
const CHUNK = 3 * 1024 * 1024 // under fs.read's 4 MiB cap
// Change the tag when the stored fields change.
const live = atom({ plugin: 'equipo-modelos', key: 'live' } as const, emptyTotals(), { shape: 'live-1' })
const emptyWeek = (): Week => ({
  base: emptyTotals(), liveAtRefresh: emptyTotals(), at: '', isBusy: false, error: '',
})
const week = atom({ plugin: 'equipo-modelos', key: 'week' } as const, emptyWeek(), { shape: 'week-1' })

const COLORS: Record<Group, string> = {
  principal: 'magenta', explorador: 'green', implementador: 'blue', revisor: 'yellow', otros: 'gray',
}

async function homeOf($: EngineInterface): Promise<string> {
  const dir = await $.env.get('CLAUDE_CONFIG_DIR')
  if (dir) return dir
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
  return `${home}/.claude`
}

/** Sums the last 7 days of every session and subagent transcript under projects/. */
async function scanWeek($: EngineInterface): Promise<Totals> {
  const since = Date.now() - 7 * DAY
  const out = emptyTotals()
  const seen = new Set<string>()

  const walk = async (dir: string, depth: number): Promise<void> => {
    const entries = await $.fs.list(dir).catch(() => [])
    for (const e of entries) {
      const path = `${dir}/${e.name}`
      if (e.kind === 'dir') {
        if (depth < 4) await walk(path, depth + 1)
        continue
      }
      if (e.kind !== 'file' || !e.name.endsWith('.jsonl') || e.mtimeMs < since) continue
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
        scanJsonl(text.slice(0, cut), group, since, seen, out)
      }
      scanJsonl(carry, group, since, seen, out)
    }
  }
  await walk(`${await homeOf($)}/projects`, 0)
  return out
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
    const base = await scanWeek($)
    await update($, week, () => ({
      base, liveAtRefresh: atStart, at: new Date().toISOString(), isBusy: false, error: '',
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
    $.ui.open({ id: PANE, title: 'Uso de tokens' }).catch(() => {})
    later($)

    return next(e)
  })

  on('command.run', { command: 'tokens' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Uso de tokens' })

    return { text: 'Token usage pane opened.' }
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

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const liveNow = await read($, live)
    const w = await read($, week)
    const cols = Math.max(10, (e.props.bodyColumns ?? 40) - 2)

    const bar = (id: string, label: string, t: Totals) => {
      const total = GROUPS.reduce((s, k) => s + t[k].cost, 0)
      const shown = GROUPS.filter(k => t[k].cost > 0)
      const share = (cost: number) => Math.max(1, Math.floor((cost / total) * 100))
      return (
        <Box flexDirection="column" marginBottom={1}>
          <Text bold>{label}</Text>
          <Box flexDirection="row" width={cols} height={1}>
            {shown.map((k, i) => {
              // the last segment takes what is left, so the bar never passes 100%
              const used = shown.slice(0, i).reduce((n, j) => n + share(t[j].cost), 0)
              const pct = i === shown.length - 1 ? Math.max(1, 100 - used) : share(t[k].cost)
              return <Box key={`${id}-bar-${k}`} width={`${pct}%`} backgroundColor={COLORS[k]} />
            })}
            {total === 0 && <Text dimColor>no data</Text>}
          </Box>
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

    return (
      <Box flexDirection="column">
        {bar('s', 'Sesión actual', liveNow)}
        {bar('w', 'Últimos 7 días', plus(w.base, liveNow, w.liveAtRefresh))}
        <Button key="refresh" label={w.isBusy ? 'Actualizando…' : 'Actualizar'} onPress={() => later($)} />
        {w.error !== '' && <Text color="red">{w.error}</Text>}
      </Box>
    )
  })
}
