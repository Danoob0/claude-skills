import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { priceOf } from './prices'
import { addUsage, emptyTotals, fmtCap, fmtCost, groupOf, levelColor, nextPoint, perPctOf, scanJsonl, widths, windowStarts } from './usage'

const line = (id: string, model: string, ts: string, usage: object) =>
  JSON.stringify({ timestamp: ts, message: { id, model, usage } })

const NOW = Date.parse('2026-12-01T12:00:00Z')
const SINCE = NOW - 7 * 86_400_000

test('agentType maps to the five groups', async () => {
  expect(groupOf(undefined)).toBe('principal')
  expect(groupOf('equipo-modelos:explorador')).toBe('explorador')
  expect(groupOf('equipo-modelos:implementador')).toBe('implementador')
  expect(groupOf('equipo-modelos:revisor')).toBe('revisor')
  for (const t of ['general-purpose', 'Explore', 'web-fetch', 'otro:explorador']) {
    expect(groupOf(t)).toBe('otros')
  }
})

test('a message.id is counted once, bad lines are ignored', async () => {
  const u = { input_tokens: 1000, output_tokens: 1000 }
  const text = [
    line('m1', 'claude-sonnet-5-5', '2026-11-30T10:00:00Z', u),
    line('m1', 'claude-sonnet-5-5', '2026-11-30T10:00:01Z', u),
    '{not json "usage"',
    line('m2', 'claude-sonnet-5-5', '2026-11-30T10:01:00Z', u),
  ].join('\n')
  const t = emptyTotals()
  scanJsonl(text, 'principal', SINCE, new Set(), t)
  expect(t.principal.input).toBe(2000)
  // sonnet 5.x: 2 in / 10 out per million
  expect(Math.round(t.principal.cost * 1e6)).toBe(Math.round((2000 * 2 + 2000 * 10) / 1e6 * 1e6))
})

test('lines older than 7 days are left out', async () => {
  const t = emptyTotals()
  const u = { input_tokens: 500 }
  scanJsonl(
    [line('a', 'claude-opus-5-5', '2026-11-20T00:00:00Z', u), line('b', 'claude-opus-5-5', '2026-11-25T00:00:00Z', u)].join('\n'),
    'revisor', SINCE, new Set(), t,
  )
  expect(t.revisor.input).toBe(500)
})

test('an unknown model is priced as Opus and marked with ≈', async () => {
  const t = emptyTotals()
  scanJsonl(line('x', 'mystery-model-9', '2026-11-30T10:00:00Z', { output_tokens: 1_000_000 }), 'otros', SINCE, new Set(), t)
  expect(Math.round(t.otros.cost * 1e6)).toBe(Math.round(20 * 1e6))
  expect(fmtCost(t.otros)).toBe('≈$20.00')
  expect(fmtCost(emptyTotals().otros)).toBe('$0.00')
})

test('Haiku 5.x is priced by the prompt size; versions match before families', async () => {
  expect(priceOf('claude-haiku-5-5', 100_000).price.in).toBe(0.1)
  expect(priceOf('claude-haiku-5-5', 100_001).price.in).toBe(0.5)
  expect(priceOf('claude-opus-4-1', 0).price.out).toBe(25)
  expect(priceOf('claude-opus-5-5', 0).price.out).toBe(20)
  expect(priceOf('claude-fable-5', 0).isKnown).toBe(true)
  // cache writes with only the total use the 1 h price, a split uses each
  const t = emptyTotals()
  scanJsonl(line('w', 'claude-sonnet-5-5', '2026-11-30T10:00:00Z', { cache_creation_input_tokens: 1_000_000 }), 'principal', SINCE, new Set(), t)
  expect(Math.round(t.principal.cost * 1e6)).toBe(Math.round(4 * 1e6))
  scanJsonl(
    line('w2', 'claude-sonnet-5-5', '2026-11-30T10:00:00Z', {
      cache_creation_input_tokens: 2_000_000,
      cache_creation: { ephemeral_5m_input_tokens: 1_000_000, ephemeral_1h_input_tokens: 1_000_000 },
    }),
    'otros', SINCE, new Set(), t,
  )
  expect(Math.round(t.otros.cost * 1e6)).toBe(Math.round(6.5 * 1e6))
})

test('a subagent turn lands in its group and shows in the pane', async ($, on) => {
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  on('agent.list', () => ({ value: [{ id: 'a1', type: 'equipo-modelos:explorador' }] as never }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.complete({
    answer: '', durationMs: 1, isAborted: false, turnId: 't', agentId: 'a1', reason: 'answer',
    usage: { input_tokens: 1_000_000, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, model: 'claude-sonnet-5-5' },
  })

  const ui = await $.ui.mount({
    plugin: 'equipo-modelos', component: 'Pane', requestId: 'uso-tokens', surface: 'desktop',
    props: { title: 'Uso de tokens', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
  })
  await ui.press({ key: 'toggle-agents' })
  expect((await ui.find({ key: 's-explorador' }))?.text).toMatch(/explorador \$2\.00 100%/)
  await ui.unmount()
})

test('a failing agent.list still counts the turn, under otros', async ($, on) => {
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  on('agent.list', () => {
    throw new Error('boom')
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const usage = { input_tokens: 1_000_000, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, model: 'claude-sonnet-5-5' }
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't', agentId: 'gone', reason: 'answer', usage })

  const ui = await $.ui.mount({
    plugin: 'equipo-modelos', component: 'Pane', requestId: 'uso-tokens', surface: 'desktop',
    props: { title: 'Uso de tokens', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
  })
  await ui.press({ key: 'toggle-agents' })
  expect((await ui.find({ key: 's-otros' }))?.text).toMatch(/otros \$2\.00 100%/)
  await ui.unmount()
})

test('live usage without a cache breakdown is priced at 5 min, transcripts at 1 h', async () => {
  const u = { cache_creation_input_tokens: 1_000_000 }
  const live = emptyTotals()
  addUsage(live.principal, 'claude-sonnet-5-5', u, '5m')
  const file = emptyTotals()
  addUsage(file.principal, 'claude-sonnet-5-5', u)
  expect(Math.round(live.principal.cost * 1e6)).toBe(2_500_000)
  expect(Math.round(file.principal.cost * 1e6)).toBe(4_000_000)
})

const PANE = {
  plugin: 'equipo-modelos', component: 'Pane', requestId: 'uso-tokens', surface: 'desktop',
  props: { title: 'Uso de tokens', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const

test('bars scale to the share used; "otras sesiones" takes its part; empty space stays', async () => {
  // $2 session + $2 others = 20 % of the limit: 10 % and 10 % of the width
  expect(widths([2], 2, 20)).toEqual([10, 10])
  expect(widths([3, 1], 0, 40)).toEqual([30, 10, 0])
  expect(widths([], 0, 40)).toEqual([0])
})

test('estimated cap = spent / share used, hidden under 5 %', async () => {
  expect(fmtCap(12, 30)).toBe('12,00 $ de ≈40 $')
  expect(fmtCap(1, 4.9)).toBe('')
})

test('windows start at resetsAt minus their length; without limits they roll', async () => {
  const lim = { five: { pct: 10, resetsAt: '2026-12-01T15:00:00Z' }, seven: { pct: 10, resetsAt: '2026-12-05T00:00:00Z' } }
  const s = windowStarts(lim, NOW)
  expect(s.five).toBe(Date.parse('2026-12-01T10:00:00Z'))
  expect(s.seven).toBe(Date.parse('2026-11-28T00:00:00Z'))
  expect(windowStarts({ five: null, seven: null }, NOW)).toEqual({ five: NOW - 5 * 3_600_000, seven: SINCE })
})

test('a side window is summed in the same pass, deduped', async () => {
  const u = { input_tokens: 1_000_000 }
  const win = { since: Date.parse('2026-12-01T10:00:00Z'), cost: 0 }
  const t = emptyTotals()
  scanJsonl(
    [line('a', 'claude-sonnet-5-5', '2026-11-30T10:00:00Z', u), line('b', 'claude-sonnet-5-5', '2026-12-01T11:00:00Z', u), line('b', 'claude-sonnet-5-5', '2026-12-01T11:00:01Z', u)].join('\n'),
    'principal', SINCE, new Set(), t, win,
  )
  expect(Math.round(t.principal.cost)).toBe(4)
  expect(Math.round(win.cost)).toBe(2)
})

test('the pane shows % used, cap and reset; the alert toasts once per reset', async ($, on) => {
  const resetsAt = new Date(Date.now() + 90 * 60_000).toISOString()
  const toasts: string[] = []
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('ui.toast', (_, a) => {
    toasts.push(a.text)

    return { value: undefined }
  })
  on('session.usage', () => ({
    value: { rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt }, { kind: 'seven_day', percentUsed: 10, resetsAt }] } as never,
  }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.complete({
    answer: '', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer',
    usage: { input_tokens: 1_000_000, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, model: 'claude-sonnet-5-5' },
  })
  await $.session.measure({ context: {} as never, rateLimits: [], changed: ['rateLimits'] })

  expect(toasts.filter(t => /5 h/.test(t))).toHaveLength(1)
  expect(toasts.filter(t => /semanal/.test(t))).toHaveLength(0)

  const ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Text', text: /te queda/ }))?.text).toBe('te queda 15 %')
  expect((await ui.find({ key: 's-cap' }))?.text).toMatch(/2,00 \$ de ≈2 \$/)
  expect(await ui.find({ type: 'Text', text: /se reinicia en 1 h \d+ min/ })).toBeTruthy()
  await ui.unmount()
})

test('without rate limits the bar is 100 % of the spend and says so', async ($, on) => {
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { rateLimits: [] } as never }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Text', text: /límite no disponible/ })).toBeTruthy()
  await ui.unmount()
})

test('other sessions fill the 5 h bar; the week counts from resetsAt', async ($, on) => {
  const at = (ms: number) => new Date(Date.now() - ms).toISOString()
  const reset5 = new Date(Date.now() + 3_600_000).toISOString() // window began 4 h ago
  const reset7 = new Date(Date.now() + 86_400_000).toISOString() // week began 6 d ago
  const u = { input_tokens: 1_000_000 }
  // 3 h ago: in both windows; 5 d ago: week only; 6.5 d ago: before the week window
  const text = [
    line('a', 'claude-sonnet-5-5', at(3 * 3_600_000), u),
    line('b', 'claude-sonnet-5-5', at(5 * 86_400_000), u),
    line('c', 'claude-sonnet-5-5', at(6.5 * 86_400_000), u),
  ].join('\n')
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('clock.after', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', () => ({ value: [{ name: 's.jsonl', kind: 'file', size: text.length, mtimeMs: Date.now(), isLink: false }] }))
  on('fs.read', () => ({ value: text }))
  on('session.usage', () => ({
    value: { rateLimits: [{ kind: 'five_hour', percentUsed: 40, resetsAt: reset5 }, { kind: 'seven_day', percentUsed: 20, resetsAt: reset7 }] } as never,
  }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'toggle-agents' })
  // 5 h window: $2 spent by another session (live is empty) of ≈$5
  expect((await ui.find({ type: 'Text', text: /otras sesiones/ }))?.text).toMatch(/otras sesiones \$2\.00/)
  expect((await ui.find({ key: 's-cap' }))?.text).toMatch(/2,00 \$ de ≈5 \$/)
  // week: a and b only ($4) of ≈$20
  expect((await ui.find({ key: 'w-cap' }))?.text).toMatch(/4,00 \$ de ≈20 \$/)
  await ui.unmount()
})

test("the live session own transcript never counts as otras sesiones", async ($, on) => {
  const reset5 = new Date(Date.now() + 3_600_000).toISOString()
  const ts = new Date(Date.now() - 3_600_000).toISOString()
  const text = line('c', 'claude-sonnet-5-5', ts, { input_tokens: 1_000_000 })
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('clock.after', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('env.get', () => ({ value: '/h' }))
  on('session.id', () => ({ value: 'cur' }))
  // a resumed session: its own file is on disk, $2 each
  on('fs.list', () => ({ value: ['cur.jsonl', 'old.jsonl'].map(name => ({ name, kind: 'file' as const, size: text.length, mtimeMs: Date.now(), isLink: false })) }))
  on('fs.read', (_, a) => ({ value: String(a.path).endsWith('old.jsonl') ? text.replace('"c"', '"o"') : text }))
  on('session.usage', () => ({ value: { rateLimits: [{ kind: 'five_hour', percentUsed: 40, resetsAt: reset5 }] } as never }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'toggle-agents' })
  // only old.jsonl counts: $2, not $4
  expect((await ui.find({ type: 'Text', text: /otras sesiones/ }))?.text).toMatch(/otras sesiones \$2\.00$/)
  await ui.unmount()
})

test('levelColor: green under 60, yellow to 79, red from 80', async () => {
  expect(levelColor(0)).toBe('green'); expect(levelColor(59)).toBe('green')
  expect(levelColor(60)).toBe('yellow'); expect(levelColor(79)).toBe('yellow')
  expect(levelColor(80)).toBe('red'); expect(levelColor(140)).toBe('red')
})

test('meter clamps: 0 % shows 100 left, 130 % shows 0 left', async ($, on) => {
  const resetsAt = new Date(Date.now() + 90 * 60_000).toISOString()
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.toast', () => ({ value: undefined }))
  on('session.usage', () => ({
    value: { rateLimits: [{ kind: 'five_hour', percentUsed: 0, resetsAt }, { kind: 'seven_day', percentUsed: 130, resetsAt }] } as never,
  }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Text', text: /^te queda 100 %$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^te queda 0 %$/ })).toBeTruthy()
  await ui.unmount()
})

test('calibration: a point needs a rise in the same reset and spend; 3 points to count', async () => {
  const at = (pct: number, cost: number, r = '2026-12-05T00:00:00Z') => ({ pct, resetsAt: r, cost })
  // first reading, a drop and a new reset only re-base
  expect(nextPoint(undefined, at(10, 0)).point).toBeUndefined()
  expect(nextPoint(at(10, 0), at(8, 1)).point).toBeUndefined()
  expect(nextPoint(at(10, 0), at(12, 1, '2026-12-12T00:00:00Z')).point).toBeUndefined()
  // same %: the baseline stays, so the dollars keep piling up
  expect(nextPoint(at(10, 0), at(10, 3)).last).toEqual(at(10, 0))
  // a rise with no Claude Code spend is not evidence
  expect(nextPoint(at(10, 2), at(12, 2)).point).toBeUndefined()
  // a rise of 2 points with $4 spent
  expect(nextPoint(at(10, 1), at(12, 5)).point).toEqual({ dp: 2, dc: 4 })
  // the resetsAt wobbling by seconds is the same window
  expect(nextPoint(at(10, 0), at(11, 1, '2026-12-05T00:00:20Z')).point).toEqual({ dp: 1, dc: 1 })
  const p = { dp: 2, dc: 4 }
  expect(perPctOf([p, p])).toBe(0)
  expect(perPctOf([p, p, { dp: 1, dc: 1 }])).toBe(9 / 5)
})

const mountCal = async (on: Parameters<TestBody>[1], opts: { store: Map<string, unknown>; pct: () => number }) => {
  const resetsAt = new Date(Date.now() + 86_400_000).toISOString()
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.toast', () => ({ value: undefined }))
  on('store.get', (_, a) => ({ value: opts.store.get(a.key) }))
  on('store.set', (_, a) => {
    opts.store.set(a.key, a.value)

    return { value: undefined }
  })
  on('session.usage', () => ({ value: { rateLimits: [{ kind: 'seven_day', percentUsed: opts.pct(), resetsAt }] } as never }))
}
const turn = ($: { turn: { complete: (i: never) => Promise<unknown> } }) =>
  $.turn.complete({
    answer: '', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer',
    usage: { input_tokens: 1_000_000, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, model: 'claude-sonnet-5-5' },
  } as never)

test('calibrating until 3 points; then CC and Resto bars and the estimated cap use them, stored', async ($, on) => {
  const store = new Map<string, unknown>()
  let pct = 10
  await mountCal(on, { store, pct: () => pct })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const n of [1, 2]) {
    pct += 2
    await turn($ as never) // $2 live and +2 % each
    expect((store.get('cal-seven_day') as unknown[]).length).toBe(n)
  }
  let ui = await $.ui.mount(PANE)
  await ui.press({ key: 'toggle-products' })
  expect(await ui.find({ type: 'Text', text: /calibrando/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /se calcula comparando/ })).toBeTruthy()
  await ui.unmount()

  pct += 2
  await turn($ as never)
  expect((store.get('cal-seven_day') as unknown[]).length).toBe(3)
  ui = await $.ui.mount(PANE) // the section stays open from the first mount
  // $1 per 1 %: $6 of Claude Code = 6 %; the account is at 16 %, so Resto = 10 %
  expect((await ui.find({ type: 'Text', text: /^6 % del tope/ }))?.text).toBe('6 % del tope semanal')
  expect((await ui.find({ type: 'Text', text: /^10 % del tope/ }))?.text).toBe('10 % del tope semanal')
  expect((await ui.find({ key: 'w-cap' }))?.text).toMatch(/6,00 \$ de ≈100 \$/)
  expect(await ui.find({ type: 'Text', text: /calibrando/ })).toBeFalsy()
  await ui.unmount()
})

test('overlapping readings give one calibration point', async ($, on) => {
  const store = new Map<string, unknown>()
  let pct = 10
  await mountCal(on, { store, pct: () => pct })
  on('session.measure', (_, e) => ({ changed: e.changed }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  pct = 12
  // no await between them: both would read the same baseline
  await Promise.all([
    $.session.measure({ context: {} as never, rateLimits: [], changed: ['rateLimits'] }),
    turn($ as never),
  ])
  expect((store.get('cal-seven_day') as unknown[]).length).toBe(1)
})

test('a stored calibration loads at session start; Resto never goes below 0', async ($, on) => {
  // 0,5 $ per 1 %: the $2 of this session is 4 %, above the account 3 %
  const store = new Map<string, unknown>([['cal-seven_day', [1, 2, 3].map(() => ({ dp: 2, dc: 1 }))]])
  await mountCal(on, { store, pct: () => 3 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await turn($ as never)
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'toggle-products' })
  expect((await ui.find({ type: 'Text', text: /^4 % del tope/ }))?.text).toBe('4 % del tope semanal')
  expect((await ui.find({ type: 'Text', text: /^0 % del tope/ }))?.text).toBe('0 % del tope semanal')
  await ui.unmount()
})

test('sections start folded and toggle; state survives reopening, resets on a new session', async ($, on) => {
  const reset7 = new Date(Date.now() + 86_400_000).toISOString()
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.toast', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { rateLimits: [{ kind: 'seven_day', percentUsed: 20, resetsAt: reset7 }] } as never }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  let ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Text', text: /del tope/ })).toBeFalsy()
  expect((await ui.find({ key: 'toggle-products' }))?.text).toBe('▸ Por producto')
  await ui.press({ key: 'toggle-products' })
  expect(await ui.find({ type: 'Text', text: /del tope/ })).toBeTruthy()
  expect((await ui.find({ key: 'toggle-products' }))?.text).toBe('▾ Por producto')
  await ui.unmount()

  ui = await $.ui.mount(PANE)
  expect((await ui.find({ key: 'toggle-products' }))?.text).toBe('▾ Por producto')
  await ui.unmount()

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  ui = await $.ui.mount(PANE)
  expect((await ui.find({ key: 'toggle-products' }))?.text).toBe('▸ Por producto')
  expect(await ui.find({ type: 'Text', text: /del tope/ })).toBeFalsy()
  await ui.unmount()
})

test('no weekly limit: week says no limit, no product toggle; narrow pane renders', async ($, on) => {
  const reset5 = new Date(Date.now() + 3_600_000).toISOString()
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.toast', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { rateLimits: [{ kind: 'five_hour', percentUsed: 40, resetsAt: reset5 }] } as never }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({
    plugin: 'equipo-modelos', component: 'Pane', requestId: 'uso-tokens', surface: 'desktop',
    props: { title: 'Uso de tokens', isFocused: false, bodyColumns: 12, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
  })
  expect(await ui.find({ type: 'Text', text: /te queda/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /límite no disponible/ })).toBeTruthy()
  expect(await ui.find({ key: 'toggle-products' })).toBeFalsy()
  await ui.unmount()
})
