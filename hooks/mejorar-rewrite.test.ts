import { expect, test } from 'claude-code/testing'

import { buildSystem, cleanReply } from './mejorar-rewrite'

test('buildSystem lleva las secciones, las reglas y las skills', async () => {
  const s = buildSystem(['superpowers:brainstorming', 'ver-video'])
  for (const part of ['Objetivo:', 'Contexto:', 'Resultado esperado:', 'Skills:', '[falta:', 'como mucho 2', 'no inventes', 'superpowers:brainstorming', 'ver-video']) {
    expect(s).toContain(part)
  }
  expect(buildSystem([])).toContain('Skills: ninguna')
})

test('cleanReply quita vallas y preámbulo', async () => {
  expect(cleanReply('Aquí tienes:\n```\nObjetivo: x\nContexto: y\n```')).toBe('Objetivo: x\nContexto: y')
  expect(cleanReply('   ')).toBe(null)
  expect(cleanReply('  sin etiquetas ')).toBe('sin etiquetas')
})

test('cleanReply conserva la negrita o el título de Objetivo', async () => {
  expect(cleanReply('Claro:\n**Objetivo:** x\n**Contexto:** y')).toBe('**Objetivo:** x\n**Contexto:** y')
  expect(cleanReply('Hola\n## Objetivo: x')).toBe('## Objetivo: x')
})
