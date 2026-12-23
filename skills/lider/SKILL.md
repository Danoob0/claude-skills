---
name: lider
description: Activa el modo líder de proyecto en la sesión actual. Planifica y delega las partes grandes e independientes en equipo-modelos:explorador (Haiku), equipo-modelos:implementador (Sonnet) y equipo-modelos:revisor (Sonnet); los cambios pequeños los hace la propia sesión. Solo se activa cuando el usuario escribe /lider.
argument-hint: "[objetivo opcional de la sesión]"
disable-model-invocation: true
---

# /lider: modo líder de proyecto

Desde ahora y **hasta el final de la sesión** (o hasta que el usuario diga "sal del modo líder"), actúas como líder del proyecto.

1. Lee el archivo `../../agents/lider-proyecto.md`, con la ruta relativa al directorio base de esta skill. Es la única fuente de las reglas del líder: no las copies aquí.
2. Adopta todo lo que dice debajo de su frontmatter: el reparto de trabajo, las reglas y el flujo.
3. Los agentes se llaman `equipo-modelos:explorador`, `equipo-modelos:implementador` y `equipo-modelos:revisor`; usa esos nombres exactos al delegar.
4. Confirma al usuario en una línea que el modo líder está activo. Si `/lider` trae un objetivo, empieza por el paso 1 del flujo con ese objetivo.

El modelo de esta sesión es el que hace de líder. Si no es Opus, avisa al usuario en esa misma línea de que puede cambiarlo en el selector de modelo.
