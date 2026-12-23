import { atom, read, update } from 'claude-code'
import type { EngineInterface, PromptSubmitInput } from 'claude-code'

import { buildSystem, cleanReply } from './mejorar-rewrite'

const hasText = atom({ plugin: 'equipo-modelos', key: 'mejorarHasText' } as const, false)
const isBusy = atom({ plugin: 'equipo-modelos', key: 'mejorarIsBusy' } as const, false)
// What the person wrote before «Mejorar»; null while the draft is not an improved one.
const original = atom({ plugin: 'equipo-modelos', key: 'mejorarOriginal' } as const, null)

// Module flag as well as the atom: two presses in one tick both read isBusy=false before either writes it.
let running = false

export async function mejorar($: EngineInterface) {
  if (running) return
  running = true
  try {
    const before = (await $.prompt.read()).text
    if (before.trim() === '') return
    await update($, isBusy, () => true)

    const usage = await $.session.usage({ breakdown: 'full' })
    const skills = usage.context.breakdown?.skills?.skillFrontmatter.map(s => s.name) ?? []
    const r = await $.model.complete({ model: 'haiku', system: buildSystem(skills), prompt: before })
    const text = r.isAnswered ? cleanReply(r.text) : null
    if (text === null) {
      $.ui.toast(`No se pudo mejorar: ${r.isAnswered ? 'respuesta vacía' : r.reason}`)
      return
    }
    if ((await $.prompt.read()).text !== before) {
      $.ui.toast('El borrador cambió; no lo he sustituido')
      return
    }
    const filled = await $.prompt.fill({ text, mode: 'replace' })
    if (!filled.isFilled) {
      $.ui.toast('No he podido poner el texto en la caja')
      return
    }
    // Improved twice: keep the first text, the one the person wrote.
    await update($, original, o => o ?? before)
  } catch (err) {
    $.ui.toast(`No se pudo mejorar: ${err instanceof Error ? err.message : String(err)}`)
  } finally {
    running = false
    await update($, isBusy, () => false)
  }
}

export async function volver($: EngineInterface) {
  const text = await read($, original)
  if (text === null) return
  const filled = await $.prompt.fill({ text, mode: 'replace' })
  if (filled.isFilled) await update($, original, () => null)
  else $.ui.toast('No he podido poner el texto en la caja')
}

export async function track($: EngineInterface, text: string) {
  const has = text.trim() !== ''
  // A draft begun in an empty box is a new one. Not reset on emptying: a submit empties the box before its hook runs.
  if (has && !(await read($, hasText))) await update($, original, () => null)
  await update($, hasText, () => has)
}

// Whether the prompt may go: improved ones, commands and what no person typed pass; the rest ask first.
export async function confirmSend($: EngineInterface, e: PromptSubmitInput) {
  const isTyped = ['composer', 'bridge', 'sdk', 'unclassified'].includes(e.origin.kind)
  if (e.command || e.isMeta || !isTyped) return true
  const mine = await read($, original)
  await update($, original, () => null)
  // Equal to the original: the improvement was undone.
  if (mine !== null && mine !== e.text) return true
  // `claude -p`: no one to ask.
  if ((await $.session.surfaces()).length === 0) return true

  const answer = await $.ui.ask('¿Enviar sin mejorar el prompt?', { options: ['Enviar así', 'No enviar'], header: 'Mejorar' }).catch(() => '')
  return answer === 'Enviar así'
}
