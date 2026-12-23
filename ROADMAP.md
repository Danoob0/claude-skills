# ROADMAP — Claude Skills

_Última actualización: 2026-12-23 · commit 1280f97 + v1.10.0_

## Objetivo
Plugin de Claude Code (`equipo-modelos`) que asigna cada tarea al modelo adecuado según su dificultad y lleva el seguimiento de cada proyecto con poco gasto de tokens.

## Estado actual
- Fase: desarrollo. Versión: **v1.10.0** (volver al texto y aviso al enviar sin mejorar, D-31), publicada e instalada en este PC; falta verla en la app. Segundo plugin: `superpowers` 7.0.2-claude-skills.1 (D-27), instalado y comprobado en sesión nueva.
- Publicado: https://github.com/Danoob0/claude-skills (público, `main`).
- En curso: probar los MCP en un PC de clase; ver la v1.10.0 en la app.

## Contexto técnico
- Stack: Markdown con frontmatter (agentes y skills de Claude Code). Windows 11 + PowerShell.
- Estructura:
  - `.claude-plugin/`: `plugin.json` y `marketplace.json` (plugin en la raíz, `source: "./"`).
  - `agents/`: `explorador` (Haiku), `implementador` (Sonnet), `revisor` (Sonnet), `lider-proyecto` (Opus).
  - `hooks/` + `types/`: mod del panel de uso (`register.tsx`, `usage.ts`, precios en `prices.ts`, test `register.test.tsx`) y el botón «Mejorar» (D-28: hooks en `register.tsx`, lógica en `mejorar.ts`, instrucciones para Haiku en `mejorar-rewrite.ts`, tests `mejorar*.test.ts(x)`). Un plugin admite un solo módulo de hooks.
  - `mcp/`: binarios net48 de los MCP `tia`, `robo`, `sw` (sin `.pdb`), declarados en `plugin.json` con `${CLAUDE_PLUGIN_ROOT}`. Actualizar: recompilar en su proyecto de origen, copiar `bin\Release\net48` sin `.pdb` y subir la versión.
  - `plugins/superpowers/`: fork de obra/superpowers 7.0.2 (MIT), segundo plugin del marketplace (D-27). Solo cambian `skills/using-superpowers/SKILL.md` y la línea `session_context` de `hooks/session-start`; LF obligatorio (`.gitattributes`).
  - `skills/`: `lider`, `map`, `scan` (patrones en `scan/references/patrones.md`), `ver-video` (script Node `ver-video/scripts/ver-video.mjs`).
- Cómo usar: `/lider [objetivo]` activa el líder; `/map` y `/map check` mantienen este archivo; `/scan skills` audita extensiones; `/ver-video <ruta|URL>` ve vídeos; `/tokens` reabre el panel de uso. Probar el mod: `claude plugin validate .` y `claude plugin test .`.

## Decisiones tomadas
| ID | Fecha | Decisión | Motivo | Alternativas |
|---|---|---|---|---|
| D-1 | 2026-11-25 | Haiku lee, Sonnet implementa, Opus coordina | No gastar Opus en leer | Opus para todo |
| D-2 | 2026-11-25 | `explorador` solo lectura | Evitar cambios del modelo barato | Todas las herramientas |
| D-3 | 2026-11-25 | El líder conserva `Read`, limitado por instrucción | Leer líneas concretas | Quitarle `Read` |
| D-5 | 2026-11-25 | `/map`: ROADMAP.md en la raíz, cargado con `@ROADMAP.md` | Leer el roadmap, no el código | Solo a mano |
| D-7 | 2026-11-25 | Distribuir como plugin + marketplace en GitHub | Otros PC y Claude Code web | Copiar `~/.claude` |
| D-8 | 2026-11-25 | Repo público | Instalar sin autenticación | Privado |
| D-9 | 2026-11-25 | Solo el plugin, sin copias sueltas en `~/.claude` | Evitar duplicados | Copias sueltas |
| D-10 | 2026-11-25 | `/scan skills`: auditoría estática de solo lectura | Detectar extensiones maliciosas | Solo antivirus |
| D-11 | 2026-11-25 | Proyectos privados fuera de este repo | No publicarlos | Excluirlos del commit |
| D-12 | 2026-11-26 | Desinstalar `audit-suite` | Escrito para otro stack; solapado | Quedarse algunas lentes |
| D-13 | 2026-11-26 | Desactivar `productivity` | Compite con ROADMAP.md | Usarlo en lugar de `/map` |
| D-14 | 2026-11-26 | `humanize-writing` en vez de `humanizer` | Más pequeño y adapta al tipo de texto | `humanizer` |
| D-15 | 2026-11-26 | `frontend-design` en vez de `taste-skill` | `taste-skill` pesa mucho y trae hook `Stop` | Ambas |
| D-16 | 2026-11-26 | El líder dirige la delegación, no `subagent-driven-development` (ampliada en D-19) | Esa skill se salta los agentes con modelo fijo | Usar la skill |
| D-17 | 2026-11-26 | En el repo público, sin `docs/`, rutas del PC ni proyectos privados | Privacidad | Reescribir historial |
| D-18 | 2026-11-27 | Líder solo a petición con `/lider`, que carga `agents/lider-proyecto.md` | «Eres el líder» no carga el agente; como subagente no delega | Líder por defecto en settings |
| D-19 | 2026-11-27 | v1.3.0: estados del implementador, agente `revisor`, escalado a Opus en la ronda 3, encargos con rutas | Ideas de superpowers sin perder el modelo fijo | Copiar superpowers entero |
| D-20 | 2026-11-27 | `/map` v1.3.0: límite en KB, commit en la cabecera, Lecciones, pasos hechos al Historial, regla de privacidad | El ROADMAP real crecía a 9 KB y se quedaba viejo | Mantener límite en líneas |
| D-21 | 2026-11-30 | Skill `ver-video` (v1.4.0): FFmpeg para fotogramas, yt-dlp para enlaces, subtítulos o whisper.cpp (CPU, `ggml-small`) para el audio; script en Node | Ver vídeos locales y de YouTube sin servicios en la nube | Python (no instalado); whisper por GPU (no hay binario Vulkan para Windows) |
| D-22 | 2026-12-01 | Panel lateral de uso (mod en el plugin, v1.5.0): barras de sesión (en directo) y 7 días (.jsonl de todos los proyectos), por agente, en USD estimados con tabla fija; se abre al iniciar y con `/tokens` | Comprobar D-1 sin servicios externos | Tokens brutos; solo sesión; mod personal fuera del repo |
| D-23 | 2026-12-02 | v1.6.0: barras escaladas al límite del plan (`rateLimits` five_hour/seven_day: % y reinicio), tope estimado ≈ gasto ÷ %, «otras sesiones» por id de sesión, semana desde el reinicio, alerta ≥ 80 % | La app da % y reinicio, no topes absolutos | Sin límite; tope fijo por plan; avisos sin color |
| D-24 | 2026-12-02 | v1.6.0: barras semanales Cuenta (exacta) / Claude Code ≈ / Resto ≈ (chats, Cowork, otros); «$ por 1 %» calibrado con Δ% vs Δ$ en directo, en `$.store` | La API no desglosa por producto y chats/Cowork no dejan uso local | Leer la web de uso con la sesión del usuario; % a mano |
| D-25 | 2026-12-02 | v1.7.0: MCP `tia`, `robo`, `sw` como binarios en `mcp/` del plugin (el usuario acepta que sean públicos) | PCs de clase: instalar el plugin y listo | Apuntar a una copia compilada por PC (variable de entorno); descargar de una release |
| D-26 | 2026-12-19 | Delegar en el explorador solo lecturas amplias; el revisor, solo para cambios no triviales | Auditoría de prompts: en Opus 5.5 delegar unas pocas lecturas y revisar cada tarea con otro subagente multiplica coste y turnos | «SIEMPRE» delegar y revisar cada tarea (D-1, D-19) |
| D-27 | 2026-12-19 | Fork de superpowers 7.0.2 en `plugins/superpowers/` (segundo plugin del marketplace) con `using-superpowers` y su hook sin lenguaje de presión; sustituye al sincronizado desde claude.ai | El texto inyectado en cada sesión («1% chance», «ABSOLUTELY MUST») hacía abrir skills sin necesidad; la copia sincronizada se sobrescribe | Editar la copia sincronizada; desactivar superpowers |
| D-28 | 2026-12-19 | Mod `mejorar-prompt`: botón «Mejorar» sobre la caja, sin atajo de teclado (Alt+E, Ctrl+Alt+R y Ctrl+Alt+W fallaron); Haiku reordena en Objetivo/Contexto/Resultado/Skills, marca `[falta: …]` y no envía. Se desarrolla en dev-mods y luego entra en el plugin | A los prompts les falta contexto y resultado y repiten; la E sola chocaría con escribir | Tecla E sola; Alt+E / Ctrl+Alt+letra; rellenar contexto leyendo el proyecto |
| D-29 | 2026-12-20 | Panel de uso rediseñado: medidores Sesión/Semana con «te queda N %», barra de 2 filas en verde/ámbar/rojo (<60/<80/≥80 %) y reinicio; «▸ Por agente» y «▸ Por producto» plegados (estado en un `atom`); «$ de ≈$» al pasar el ratón. Solo cambia el dibujo de `register.tsx` | Ver de un vistazo cuánto queda; el panel estaba recargado | Barra pintada por agente (el color ya no avisaría); pestañas; mod nuevo desde cero (duplica datos y tests) |
| D-30 | 2026-12-20 | Licencia MIT para el plugin, autor «Danoob» sin correo | La pide `plugin validate`; misma licencia que el fork de superpowers | Sin licencia; GPL |
| D-31 | 2026-12-21 | v1.10.0: botón «↩ Volver a mi texto» y aviso al enviar sin mejorar («Enviar así» / «No enviar»); no pregunta con comandos `/`, avisos automáticos ni `claude -p` | No enviar por error un prompt sin mejorar | Preguntar siempre, también tras mejorar |

## Alternativas descartadas
- Agentes y skills en el chat de claude.ai: no existen allí; solo en Claude Code.

## Próximos pasos
- [ ] En sesión nueva, probar la v1.10.0 en la app: «Volver a mi texto», el aviso al enviar y que «No enviar» deja el texto en la caja.
- [ ] En sesión nueva, ver la barra del panel v1.9.1 (gris liso, sin saltos de línea) y el botón «Mejorar» en la app.
- [ ] Comparar en `/tokens` el gasto del explorador y del revisor antes y después de D-26.
- [ ] Probar la v1.7.1 en un PC de clase (usuario en el grupo «Siemens TIA Openness»).
- [ ] Comprobar en sesión nueva `/ver-video` y el panel (`/tokens`, hover, «Actualizar»).
- [ ] Revisar `hooks/prices.ts` cuando cambien los precios.
- [ ] Verificar que `/map` se autoactiva en un proyecto grande.
- [ ] Decidir sobre OmniRoute, Graphify y Agent Skills (ver Preguntas abiertas).

## Preguntas abiertas
- ¿Aceptar la evaluación del 2026-11-26? Propuesta: OmniRoute no; Graphify solo en repos grandes; Agent Skills no (se solapa con superpowers y `/map`).

## Lecciones
- Actualizar un plugin son dos pasos: `/plugin marketplace update claude-skills` **y** `/plugin update equipo-modelos@claude-skills`; después, sesión nueva. Si la versión no cambia, `/plugin update` no baja nada aunque haya commits nuevos.
- El CLI `claude` no está en el PATH; el de la app está en `%LOCALAPPDATA%\Claude-Data\...\claude-code\<versión>\claude.exe`.
- Los plugins sincronizados desde claude.ai no están en `settings.json`: se quitan en los ajustes de plugins de claude.ai.
- Los agentes del plugin se llaman con prefijo (`equipo-modelos:explorador`); el nombre corto puede no resolverse.
- Un líder lanzado como subagente no puede delegar: debe ser el agente principal.
- yt-dlp necesita un motor de JavaScript para YouTube (`--js-runtimes node:<ruta>`), y pedir subtítulos con `es.*` incluye traducciones automáticas que acaban en HTTP 429.
- Probar un MCP stdio a mano: mantener stdin abierto unos segundos tras `initialize`; si se cierra al momento, el servidor sale sin contestar.
- Un mod que no cargó no tiene `.claude-plugin/types/` y sus comandos no existen. Los archivos escritos por subagentes parecen no disparar la recarga en caliente (supuesto).
- En la app de escritorio, Alt+letra abre el menú de la app y no llega al mod; con teclado español Ctrl+Alt+letra (= AltGr) solo llega a `prompt.edit` si escribe un carácter (Ctrl+Alt+E → €); si no escribe nada, no hay evento. Los stubs de test para llamadas en `$` (`prompt.read`, `model.complete`…) devuelven `{ value }`, y cada evento solo puede registrarse una vez por test.
- En la app de escritorio los caracteres de relleno (`░`) no miden una celda y saltan de línea: dibujar las barras con `Box` y `backgroundColor`, no con texto. La terminal y los tests no lo detectan; hay que mirar la app.

## Historial
- 2026-11: v1.1–v1.4 (D-1 a D-21): equipo, `/map`, `/scan`, `/lider` probado en sesión nueva, `ver-video` probada en local, YouTube y whisper.
- 2026-12-01: Panel de uso de tokens (D-22): mod revisado (2 rondas, 8/8 tests) e integrado en el plugin como v1.5.0 (revisor ✅).
- 2026-12-02: v1.6.0 con límites del plan y barras por producto (D-23, D-24), revisor ✅ tras 4 rondas, 20/20 tests; publicada en GitHub, sin verlo aún en la app.
- 2026-12-02: v1.7.0 con los MCP en el plugin (D-25): 147 archivos idénticos al origen, `initialize` responde en los tres, revisor ✅, publicada.
- 2026-12-19: Auditoría de prompts. v1.7.1 con D-26 (delegar solo lecturas amplias, revisor solo en cambios no triviales) y fork de superpowers (D-27): instalado y comprobado en sesión nueva, sin `EXTREMELY_IMPORTANT`.
- 2026-12-20: Panel de uso rediseñado (D-29), v1.8.0: medidores «te queda», secciones plegables. 2 tareas, revisor ✅ (un fallo corregido: `view` sin declarar en `types/`), 24/24 tests, `validate` pasa con los avisos de siempre.
- 2026-12-20: Mod `mejorar-prompt` (D-28): 12/12 tests, revisor ✅ (1 Important + 2 subidos, arreglados); el botón funciona en la app; atajo de teclado descartado.
- 2026-12-20: v1.9.0: `mejorar-prompt` integrado en el plugin (hooks en `register.tsx`, atoms `mejorarHasText`/`mejorarIsBusy`), 36/36 tests.
- 2026-12-20: v1.9.1: la parte libre de los medidores pasa de `░` a una caja gris (se montaba sobre el texto en la app), 36/36 tests.
- 2026-12-21: v1.10.0 (D-31): volver al texto original y aviso al enviar sin mejorar, 43/43 tests; sin ver en la app.

## Archivo
- D-4 (agentes en `~/.claude/agents/`) y D-6 (sin copia de proyecto): sustituidas por D-7 y D-9.
