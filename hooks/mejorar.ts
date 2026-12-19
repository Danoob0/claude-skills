import { atom, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import { buildSystem, cleanReply } from './mejorar-rewrite'

const hasText = atom({ plugin: 'equipo-modelos', key: 'mejorarHasText' } as const, false)
const isBusy = atom({ plugin: 'equipo-modelos', key: 'mejorarIsBusy' } as const, false)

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
    if (!filled.isFilled) $.ui.toast('No he podido poner el texto en la caja')
  } catch (err) {
    $.ui.toast(`No se pudo mejorar: ${err instanceof Error ? err.message : String(err)}`)
  } finally {
    running = false
    await update($, isBusy, () => false)
  }
}

export function track($: EngineInterface, text: string) {
  return update($, hasText, () => text.trim() !== '')
}
