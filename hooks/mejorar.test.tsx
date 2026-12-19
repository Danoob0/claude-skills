import { expect, test } from 'claude-code/testing'

// shortcut: AbovePrompt props stubbed as any; the mod reads only hasSurvey.
const BAND = { plugin: 'equipo-modelos', component: 'AbovePrompt', props: { hasSurvey: false } as any } as const
const SURFACES = ['terminal', 'desktop'] as const

type Stubs = { draft: string; reply: string | null; calls: any[]; filled: string[]; toasts: string[]; onModel?: () => void; usageThrows?: boolean; fillRefuses?: boolean }

// shortcut: stubs typed loosely (`as any`) because SessionUsage and ModelCompleteResult are large; fine for tests.
function stub(on: any, s: Stubs) {
  on('prompt.edit', (_: unknown, e: any) => {
    const text = e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end)
    return { text, cursor: e.start + e.inputText.length }
  })
  on('prompt.read', () => ({ value: { text: s.draft, cursor: s.draft.length } }))
  on('session.usage', () => { if (s.usageThrows) throw new Error('boom'); return { value: { context: { breakdown: { skills: { skillFrontmatter: [{ name: 'ver-video' }] } } } } } as any })
  on('model.complete', async (_: unknown, e: any) => {
    s.calls.push(e)
    s.onModel?.()
    await Promise.resolve()
    return { value: (s.reply === null ? { isAnswered: false, reason: 'api-error' } : { isAnswered: true, text: s.reply }) as any }
  })
  on('prompt.fill', (_: unknown, e: any) => {
    if (s.fillRefuses) return { isFilled: false, text: s.draft, cursor: 0 }
    s.filled.push(e.text)
    return { isFilled: true, text: e.text, cursor: e.text.length }
  })
  on('ui.toast', (_: unknown, e: any) => {
    s.toasts.push(e.text)
    return { value: undefined }
  })
}

const fresh = (draft: string, reply: string | null = 'Objetivo: x'): Stubs => ({ draft, reply, calls: [], filled: [], toasts: [] })
const seed = ($: any, text: string) => $.prompt.edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: text })

test('sin texto no hay fila', async ($, on) => {
  stub(on, fresh(''))
  for (const surface of SURFACES) {
    for (const text of ['', '   ']) {
      await seed($, text)
      const ui = await $.ui.mount({ ...BAND, surface })
      expect(await ui.find({ type: 'Button' })).toBeUndefined()
      await ui.unmount()
    }
  }
})

test('mejorar sustituye el borrador', async ($, on) => {
  const s = fresh('arregla el panel arregla el panel', 'Objetivo: arreglar el panel')
  stub(on, s)
  for (const surface of SURFACES) {
    Object.assign(s, { calls: [], filled: [] })
    await seed($, s.draft)
    const ui = await $.ui.mount({ ...BAND, surface })
    await ui.press({ key: 'mejorar' })
    expect(s.filled).toEqual(['Objetivo: arreglar el panel'])
    expect(s.calls[0].model).toBe('haiku')
    expect(s.calls[0].prompt).toBe('arregla el panel arregla el panel')
    expect(s.calls[0].system).toContain('ver-video')
    await ui.unmount()
  }
})

test('no pisa si el borrador cambió', async ($, on) => {
  const s = fresh('hola')
  s.onModel = () => { s.draft = 'hola, sigo escribiendo' }
  stub(on, s)
  await seed($, 'hola')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'mejorar' })
  expect(s.filled).toEqual([])
  expect(s.toasts).toEqual(['El borrador cambió; no lo he sustituido'])
  await ui.unmount()
})

test('fallo del modelo deja el borrador', async ($, on) => {
  const s = fresh('hola')
  stub(on, s)
  for (const reply of [null, '   ']) {
    Object.assign(s, { reply, filled: [], toasts: [] })
    await seed($, 'hola')
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    await ui.press({ key: 'mejorar' })
    expect(s.filled).toEqual([])
    expect(s.toasts.length).toBe(1)
    expect(s.toasts[0]!.startsWith('No se pudo mejorar')).toBe(true)
    await ui.unmount()
  }
})

test('dos pulsaciones, una llamada', async ($, on) => {
  const s = fresh('hola')
  stub(on, s)
  await seed($, 'hola')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await Promise.all([ui.press({ key: 'mejorar' }), ui.press({ key: 'mejorar' })])
  expect(s.calls.length).toBe(1)
  await ui.unmount()
})

// Give any stray background work a chance to run before asserting.
const settle = () => new Promise(r => (globalThis as any).setTimeout(r, 0))

const key = ($: any, k: { key: string; ctrl?: true; meta?: true }, text: string) =>
  $.prompt.edit({ origin: { kind: 'composer' }, key: k, text, cursor: text.length, start: text.length, end: text.length, inputText: k.key })

test('e normal escribe', async ($, on) => {
  const s = fresh('hola')
  stub(on, s)
  const box = await key($, { key: 'e' }, 'hola')
  expect(box.text).toBe('holae')
  expect(s.calls.length).toBe(0)
})

test('un error inesperado avisa', async ($, on) => {
  const s = fresh('hola')
  s.usageThrows = true
  stub(on, s)
  await seed($, 'hola')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'mejorar' })
  expect(s.toasts.length).toBe(1)
  expect(s.toasts[0]!.startsWith('No se pudo mejorar')).toBe(true)
  await ui.unmount()
})

test('si la caja no acepta el texto, avisa', async ($, on) => {
  const s = fresh('hola')
  s.fillRefuses = true
  stub(on, s)
  await seed($, 'hola')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'mejorar' })
  expect(s.toasts).toEqual(['No he podido poner el texto en la caja'])
  await ui.unmount()
})


test('ningún atajo de teclado llama al modelo', async ($, on) => {
  const s = fresh('hola')
  stub(on, s)
  for (const k of [{ key: 'w', ctrl: true, meta: true }, { key: 'e', ctrl: true, meta: true }, { key: 'e', meta: true }] as const) {
    const box = await key($, k, 'hola')
    expect(box.text).toBe('hola' + k.key)
  }
  await settle()
  expect(s.calls.length).toBe(0)
})
