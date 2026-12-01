# ROADMAP — Claude Skills

_Última actualización: 2026-12-02 · commit 36f3910_

## Objetivo
Plugin de Claude Code (`equipo-modelos`) que asigna cada tarea al modelo adecuado según su dificultad y lleva el seguimiento de cada proyecto con poco gasto de tokens.

## Estado actual
- Fase: desarrollo. Versión: **v1.6.0** (límites del plan en el panel), publicada; instalada en este PC la v1.5.0.
- Publicado: https://github.com/Danoob0/claude-skills (público, `main`), v1.6.0 en `origin/main` (commit 36f3910).
- En curso: actualizar el plugin instalado a la v1.6.0 y ver el panel funcionando en la app.

## Contexto técnico
- Stack: Markdown con frontmatter (agentes y skills de Claude Code). Windows 11 + PowerShell.
- Estructura:
  - `.claude-plugin/`: `plugin.json` y `marketplace.json` (plugin en la raíz, `source: "./"`).
  - `agents/`: `explorador` (Haiku), `implementador` (Sonnet), `revisor` (Sonnet), `lider-proyecto` (Opus).
  - `hooks/` + `types/`: mod del panel de uso (`register.tsx`, `usage.ts`, precios en `prices.ts`, test `register.test.tsx`).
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

## Alternativas descartadas
- Agentes y skills en el chat de claude.ai: no existen allí; solo en Claude Code.

## Próximos pasos
- [ ] Comprobar en sesión nueva `/ver-video` y el panel (`/tokens`, hover, «Actualizar»).
- [ ] Añadir `author` y LICENSE (los pide `plugin validate` para el directorio).
- [ ] Revisar `hooks/prices.ts` cuando cambien los precios.
- [ ] Verificar que `/map` se autoactiva en un proyecto grande.
- [ ] Decidir sobre OmniRoute, Graphify y Agent Skills (ver Preguntas abiertas).

## Preguntas abiertas
- ¿Aceptar la evaluación del 2026-11-26? Propuesta: OmniRoute no; Graphify solo en repos grandes; Agent Skills no (se solapa con superpowers y `/map`).

## Lecciones
- Actualizar un plugin son dos pasos: `/plugin marketplace update claude-skills` **y** `/plugin update equipo-modelos@claude-skills`; después, sesión nueva.
- El CLI `claude` no está en el PATH; el de la app está en `%LOCALAPPDATA%\Claude-Data\...\claude-code\<versión>\claude.exe`.
- Los plugins sincronizados desde claude.ai no están en `settings.json`: se quitan en los ajustes de plugins de claude.ai.
- Los agentes del plugin se llaman con prefijo (`equipo-modelos:explorador`); el nombre corto puede no resolverse.
- Un líder lanzado como subagente no puede delegar: debe ser el agente principal.
- yt-dlp necesita un motor de JavaScript para YouTube (`--js-runtimes node:<ruta>`), y pedir subtítulos con `es.*` incluye traducciones automáticas que acaban en HTTP 429.
- Un mod que no cargó no tiene `.claude-plugin/types/` y sus comandos no existen. Los archivos escritos por subagentes parecen no disparar la recarga en caliente (supuesto).

## Historial
- 2026-11: v1.1–v1.4 (D-1 a D-21): equipo, `/map`, `/scan`, `/lider` probado en sesión nueva, `ver-video` probada en local, YouTube y whisper.
- 2026-12-01: Panel de uso de tokens (D-22): mod revisado (2 rondas, 8/8 tests) e integrado en el plugin como v1.5.0 (revisor ✅).
- 2026-12-02: v1.6.0 con límites del plan y barras por producto (D-23, D-24), revisor ✅ tras 4 rondas, 20/20 tests; publicada en GitHub, sin verlo aún en la app.

## Archivo
- D-4 (agentes en `~/.claude/agents/`) y D-6 (sin copia de proyecto): sustituidas por D-7 y D-9.
