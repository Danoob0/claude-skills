# equipo-modelos

Plugin de Claude Code que asigna cada tarea al modelo adecuado según su dificultad y lleva un ROADMAP del proyecto.

## Contenido
| Componente | Modelo | Función |
|---|---|---|
| `agents/explorador.md` | Haiku | Lectura y búsqueda; solo lectura |
| `agents/implementador.md` | Sonnet | Implementa, verifica y responde con un estado (DONE, DONE_WITH_CONCERNS, NEEDS_CONTEXT, BLOCKED) |
| `agents/revisor.md` | Sonnet | Revisa las tareas no triviales: cumple el encargo y hallazgos Crítico/Importante/Menor; solo lectura |
| `agents/lider-proyecto.md` | Opus | Planifica, hace los cambios pequeños y delega las partes grandes e independientes |
| `skills/lider/` | El de la sesión | `/lider`: activa en la sesión actual las reglas de `agents/lider-proyecto.md`; solo se activa si lo escribes tú |
| `skills/map/` | — | `/map`: crea o actualiza `ROADMAP.md` y lo conecta al `CLAUDE.md` del proyecto |
| `skills/scan/` | — | `/scan skills`: auditoría de solo lectura de skills, agentes, plugins, hooks, MCP y permisos; busca malware, inyección de instrucciones, exfiltración y ejecución sin permiso, con énfasis en extensiones no oficiales. Guarda el informe en `~/.claude/scan-reports/` |
| `skills/ver-video/` | — | `/ver-video <ruta o URL>`: fotogramas con marca de tiempo + transcripción (subtítulos o whisper.cpp local). Requiere FFmpeg; yt-dlp para enlaces; whisper.cpp para audio sin subtítulos |

## Panel de uso de tokens
Un panel lateral muestra el consumo de tokens con dos barras, «Sesión actual» y «Semana», repartido por grupos: principal, explorador, implementador, revisor y otros. Incluye el coste estimado en USD, calculado con una tabla fija de precios en `hooks/prices.ts` (actualízala si cambian las tarifas). Con suscripción, cada barra ocupa el límite de su ventana (5 horas y semanal): muestra el % usado, un tope estimado en USD, cuánto falta para el reinicio y el gasto de otras sesiones; a partir del 80 % se marca en rojo y avisa una vez. Además, tres barras semanales: «Cuenta» (el % exacto), «Claude Code (este PC)» y «Resto» (chats, Cowork y otros dispositivos); estas dos son estimaciones que se calibran solas comparando lo que gasta Claude Code con lo que sube el % semanal, y muestran «calibrando…» hasta tener datos. Sin datos de límite, las barras muestran solo el gasto. `/tokens` lo reabre. Requiere una versión de Claude Code con soporte de mods.

## Botón «Mejorar»
Con texto en la caja de mensajes aparece encima una fila con «✨ Mejorar». Al pulsarlo, Haiku reescribe el borrador en cuatro partes (Objetivo, Contexto, Resultado esperado y Skills, con como mucho 2 skills sugeridas de las que tienes instaladas), quita repeticiones y marca con [falta: …] lo que no dijiste, sin inventarlo. El texto nuevo sustituye al borrador sin enviarse; si sigues escribiendo mientras Haiku responde, no se toca. Después aparece «↩ Volver a mi texto», que recupera lo que escribiste. Mejorar es opcional: al enviar no se pregunta nada. No tiene atajo de teclado: en la app de escritorio Alt+letra abre el menú y, con teclado español, Ctrl+Alt+letra solo llega si escribe un carácter. Requiere una versión de Claude Code con soporte de mods.

## MCP tia, robo y sw
El plugin trae los servidores MCP `tia`, `robo` y `sw` ya compilados (`mcp/`). Solo Windows, con TIA Portal, el robot y SolidWorks instalados; Openness exige que el usuario esté en el grupo «Siemens TIA Openness».

## superpowers (fork)
`plugins/superpowers/` es un fork de [obra/superpowers](https://github.com/obra/superpowers) 7.1.0 (licencia MIT, en `plugins/superpowers/LICENSE`). Cambia lo siguiente, que hay que volver a aplicar al actualizarlo:
- `using-superpowers` y la línea `session_context` de `hooks/session-start`: el mismo criterio sin lenguaje de presión.
- `brainstorming`: los arreglos pequeños que pides se hacen y se enseñan, sin aprobación previa.
- `test-driven-development`: el código escrito antes que su test no se borra; se comprueba que el test falla sin él.
- `requesting-code-review`: solo cambios no triviales.
- `writing-plans` y `subagent-driven-development`: en modo `/lider` mandan las reglas del líder.

 Instálalo con `/plugin install superpowers@claude-skills` y desactiva el superpowers original (si llega sincronizado desde claude.ai, en sus ajustes de plugins): los dos a la vez duplican las skills y el hook.

## Instalación (en cualquier ordenador)
Dentro de Claude Code:

```
/plugin marketplace add Danoob0/claude-skills
/plugin install equipo-modelos@claude-skills
/plugin install superpowers@claude-skills
```

`superpowers` es opcional (ver «superpowers (fork)»); si lo instalas, desactiva el superpowers original.

Para que el líder dirija la sesión, escribe `/lider` (o `/lider <objetivo>`) en cualquier sesión. Solo se activa cuando tú lo pides. Desde la terminal también puedes arrancar ya con él: `claude --agent equipo-modelos:lider-proyecto`.

## Claude Code en la web
Las sesiones web solo ven el repositorio del proyecto. Para usar el plugin allí, añádelo al `.claude/settings.json` de cada proyecto:

```json
{
  "extraKnownMarketplaces": {
    "claude-skills": { "source": { "source": "github", "repo": "Danoob0/claude-skills" } }
  },
  "enabledPlugins": {
    "equipo-modelos@claude-skills": true,
    "superpowers@claude-skills": true
  }
}
```

## Actualizar
Edita los archivos, sube la versión en `.claude-plugin/plugin.json` y `marketplace.json`, haz push y, en cada ordenador, ejecuta `/plugin marketplace update claude-skills` y luego `/plugin update equipo-modelos@claude-skills` (o `superpowers@claude-skills`). Sin subir la versión, `/plugin update` no baja los cambios.
