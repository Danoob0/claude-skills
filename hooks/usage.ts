import type { Group, GroupTotals, Totals } from '../types'
import { priceOf } from './prices'

export const GROUPS: Group[] = ['principal', 'explorador', 'implementador', 'revisor', 'otros']

export const emptyGroup = (): GroupTotals => ({
  cost: 0, input: 0, output: 0, cacheWrite: 0, cacheRead: 0, approx: false,
})
export const emptyTotals = (): Totals => ({
  principal: emptyGroup(), explorador: emptyGroup(), implementador: emptyGroup(),
  revisor: emptyGroup(), otros: emptyGroup(),
})

// No agentType: the main loop, a mod's call or a compaction.
export function groupOf(agentType?: string): Group {
  if (!agentType) return 'principal'
  const m = /^equipo-modelos:(explorador|implementador|revisor)$/.exec(agentType)
  return m ? (m[1] as Group) : 'otros'
}

export type RawUsage = {
  input_tokens?: number
  output_tokens?: number
  cache_creation_input_tokens?: number
  cache_read_input_tokens?: number
  cache_creation?: { ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number }
  ephemeral_5m_input_tokens?: number
  ephemeral_1h_input_tokens?: number
}

/** Adds one response's usage to a group (mutates `g`). */
export function addUsage(
  g: GroupTotals, model: string, u: RawUsage, noSplit: '5m' | '1h' = '1h',
): void {
  const input = u.input_tokens ?? 0
  const output = u.output_tokens ?? 0
  const read = u.cache_read_input_tokens ?? 0
  const write = u.cache_creation_input_tokens ?? 0
  const w5 = u.cache_creation?.ephemeral_5m_input_tokens ?? u.ephemeral_5m_input_tokens
  const w1 = u.cache_creation?.ephemeral_1h_input_tokens ?? u.ephemeral_1h_input_tokens
  // Without a breakdown: a transcript line is priced at 1 h (what Claude Code writes), live usage at 5 min (as /cost does).
  const hasSplit = w5 !== undefined || w1 !== undefined
  const n5 = hasSplit ? (w5 ?? 0) : noSplit === '5m' ? write : 0
  const n1 = hasSplit ? (w1 ?? Math.max(0, write - n5)) : noSplit === '5m' ? 0 : write
  const { price, isKnown } = priceOf(model, input + write + read)
  g.cost += (input * price.in + output * price.out + n5 * price.w5m + n1 * price.w1h + read * price.read) / 1e6
  g.input += input
  g.output += output
  g.cacheWrite += write
  g.cacheRead += read
  if (!isKnown) g.approx = true
}

/**
 * Sums the assistant lines of one .jsonl text into `into[group]`. `seen` holds the
 * message.id counted so far (one message spans several lines). Bad lines are skipped.
 */
export function scanJsonl(
  text: string, group: Group, since: number, seen: Set<string>, into: Totals,
): void {
  for (const line of text.split('\n')) {
    if (!line.includes('"usage"')) continue
    try {
      const o = JSON.parse(line)
      const m = o?.message
      if (!m?.usage || typeof m.model !== 'string' || m.model.startsWith('<')) continue
      const at = Date.parse(o.timestamp)
      if (!(at >= since)) continue
      if (typeof m.id === 'string') {
        if (seen.has(m.id)) continue
        seen.add(m.id)
      }
      addUsage(into[group], m.model, m.usage)
    } catch {
      // not parseable: ignore
    }
  }
}

/** a + b - minus, per group. */
export function plus(a: Totals, b: Totals, minus?: Totals): Totals {
  const out = emptyTotals()
  for (const k of GROUPS) {
    const o = out[k]
    for (const f of ['cost', 'input', 'output', 'cacheWrite', 'cacheRead'] as const) {
      o[f] = a[k][f] + b[k][f] - (minus ? minus[k][f] : 0)
    }
    o.approx = a[k].approx || b[k].approx
  }
  return out
}

export const fmtCost = (g: GroupTotals) => `${g.approx ? '≈' : ''}$${g.cost.toFixed(2)}`
export const fmtTokens = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n)
