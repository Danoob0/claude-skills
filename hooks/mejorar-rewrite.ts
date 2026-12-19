export function buildSystem(skills: readonly string[]): string {
  const list = skills.length ? skills.map(s => `- ${s}`).join('\n') : '(no hay skills)'

  return [
    'Reescribe el borrador de prompt del usuario para que Claude lo entienda a la primera.',
    'Responde solo con el texto reescrito, en el idioma del borrador, con estas cuatro secciones en este orden:',
    'Objetivo: qué hay que conseguir.',
    'Contexto: proyecto, archivos, situación y por qué.',
    'Resultado esperado: qué debe quedar hecho y cómo se comprueba.',
    'Skills: «Usa la skill `<nombre>`», como mucho 2, elegidas de la lista; si ninguna encaja, escribe «Skills: ninguna».',
    'Reglas:',
    '- Quita palabras repetidas y lo que se explique dos veces.',
    '- Importante: no inventes contexto ni detalles: si falta algo importante, escribe [falta: <qué falta>].',
    '- No añadas saludos, explicaciones ni bloques de código alrededor.',
    'Skills disponibles:',
    list,
  ].join('\n')
}

export function cleanReply(text: string): string | null {
  let t = text.replace(/```[a-z]*\n?/gi, '')
  // Cut from the start of the line that holds «Objetivo», so «**Objetivo:**» or «## Objetivo» stays whole.
  const i = t.search(/^[#*_\s-]*Objetivo\b/m)
  if (i > 0) t = t.slice(i)
  t = t.trim()

  return t === '' ? null : t
}
