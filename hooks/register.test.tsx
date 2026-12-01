import { expect, test } from 'claude-code/testing'

import { priceOf } from './prices'
import { addUsage, emptyTotals, fmtCost, groupOf, scanJsonl } from './usage'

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
