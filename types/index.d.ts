export type Group = 'principal' | 'explorador' | 'implementador' | 'revisor' | 'otros'

export type GroupTotals = {
  cost: number
  input: number
  output: number
  cacheWrite: number
  cacheRead: number
  // some of the cost came from a model with no known price (priced as Opus)
  approx: boolean
}

export type Totals = Record<Group, GroupTotals>

export type Week = {
  base: Totals
  // what the live totals were when `base` was scanned: only the rest is added on top
  liveAtRefresh: Totals
  // spend of the 5 h window read from transcripts (this session included)
  five: number
  // the reset times the scan was made for: a change means a window rolled over
  scanKey: string
  at: string
  isBusy: boolean
  error: string
}

// a rate-limit window as the app reports it
export type Lim = { pct: number; resetsAt: string }
// `warned`: kind -> the resetsAt already toasted, so a window warns once per reset
// the last reading a calibration point starts from: the % and the live Claude Code spend ($) at that moment
export type Last = { pct: number; resetsAt: string; cost: number }
// one calibration point: how much the % rose (dp) while Claude Code spent dc dollars
export type Cal = { dp: number; dc: number }
export type Limits = {
  five: Lim | null
  seven: Lim | null
  warned: Record<string, string>
  last: Record<string, Last>
  // dollars per 1 % by window kind, from the stored points; v is 0 until n >= 3
  perPct: Record<string, { v: number; n: number }>
}

declare module 'claude-code' {
  interface PluginState {
    'equipo-modelos': { live: Shaped<Totals>; week: Shaped<Week>; limits: Shaped<Limits>; view: Shaped<{ agents: boolean; products: boolean }>; mejorarHasText: boolean; mejorarIsBusy: boolean; mejorarOriginal: string | null }
  }
}
