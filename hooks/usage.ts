import type { Cal, Group, GroupTotals, Last, Lim, Totals } from '../types'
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
  win?: { since: number; cost: number }, // a shorter window summed in the same pass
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
      if (win && at >= win.since) {
        const g = emptyGroup()
        addUsage(g, m.model, m.usage)
        win.cost += g.cost
      }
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

export const sumCost = (t: Totals) => GROUPS.reduce((s, k) => s + t[k].cost, 0)

const H = 3_600_000
/** Where each window starts: its reset minus its length when the app reports it, else rolling 5 h / 7 d. */
export function windowStarts(l: { five: Lim | null; seven: Lim | null }, now: number): { five: number; seven: number } {
  const from = (w: Lim | null, span: number) => (w ? Date.parse(w.resetsAt) - span : NaN)
  const f = from(l.five, 5 * H)
  const s = from(l.seven, 7 * 24 * H)
  return { five: f >= 0 ? f : now - 5 * H, seven: s >= 0 ? s : now - 7 * 24 * H }
}

/** Widths (% of the bar) of each cost and then `other`, so that together they span `pct`% (bar = 100 % of the limit). */
export function widths(costs: number[], other: number, pct: number): number[] {
  const total = costs.reduce((s, c) => s + c, other)
  let left = 100
  return [...costs, other].map(c => {
    const w = total <= 0 || c <= 0 ? 0 : Math.min(left, Math.max(1, Math.round((c / total) * pct)))
    left -= w
    return w
  })
}

export const fmtUsd = (n: number) => `${n.toFixed(2).replace('.', ',')} $`
/** Spend and estimated cap of a window (spend / share used); empty under 5 %. */
export const fmtCap = (spent: number, pct: number, perPct = 0) =>
  perPct > 0
    ? `${fmtUsd(spent)} de ≈${Math.round(perPct * 100)} $`
    : pct < 5 ? '' : `${fmtUsd(spent)} de ≈${Math.round(spent / (pct / 100))} $`

export function fmtReset(resetsAt: string, now: number): string {
  const min = Math.max(0, Math.round((Date.parse(resetsAt) - now) / 60_000))
  if (min >= 1440) {
    const h = Math.round(min / 60) // whole hours, the carry into days included
    return `${Math.floor(h / 24)} d ${h % 24} h`
  }
  return `${Math.floor(min / 60)} h ${min % 60} min`
}

export const WARN = 80
/** Meter color by share used: green < 60, yellow 60-79, red from WARN. */
export const levelColor = (pct: number): 'green' | 'yellow' | 'red' => (pct >= WARN ? 'red' : pct >= 60 ? 'yellow' : 'green')

export const MIN_POINTS = 3
export const MAX_POINTS = 20
const minuteOf = (r: string) => Math.round(Date.parse(r) / 60_000)

/** Dollars per 1 % from the stored points; 0 (not calibrated) under 3 points. */
export function perPctOf(pts: Cal[]): number {
  const dp = pts.reduce((s, p) => s + p.dp, 0)
  return pts.length >= MIN_POINTS && dp > 0 ? pts.reduce((s, p) => s + p.dc, 0) / dp : 0
}

/**
 * Calibration step between two readings of one window. The baseline moves only when the % moves, so
 * the dollars spent in between pile up until it does. A point needs a rise within the same reset and
 * some Claude Code spend; a drop or a new reset only re-bases (the cap itself does not change at a reset).
 * shortcut: chats used at the same time as Claude Code inflate the dollars per 1 %, a bit; unavoidable
 * with only the account % to compare against.
 */
export function nextPoint(prev: Last | undefined, cur: Last): { last: Last; point?: Cal } {
  if (!prev || minuteOf(prev.resetsAt) !== minuteOf(cur.resetsAt) || cur.pct < prev.pct || cur.cost < prev.cost) {
    return { last: cur }
  }
  if (cur.pct === prev.pct) return { last: prev }
  const dc = cur.cost - prev.cost
  return dc > 0 ? { last: cur, point: { dp: cur.pct - prev.pct, dc } } : { last: cur }
}
