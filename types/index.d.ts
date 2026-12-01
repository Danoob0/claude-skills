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
  at: string
  isBusy: boolean
  error: string
}

declare module 'claude-code' {
  interface PluginState {
    'equipo-modelos': { live: Shaped<Totals>; week: Shaped<Week> }
  }
}
