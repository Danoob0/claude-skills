# ROADMAP — Claude Skills

_Última actualización: 2026-11-27 · commit de33dd5_

## Objetivo
Plugin de Claude Code (`equipo-modelos`) que asigna cada tarea al modelo adecuado según su dificultad y lleva el seguimiento de cada proyecto con poco gasto de tokens.

## Estado actual
- Fase: desarrollo. Versión en curso: **v1.3.0** (sin publicar).
- Publicado: https://github.com/Danoob0/claude-skills (público, `main`), instalado en este PC en la v1.2.0.
- En curso: publicar la v1.3.0, actualizar el plugin y probar `/lider` en una sesión nueva.

## Contexto técnico
- Stack: Markdown con frontmatter (agentes y skills de Claude Code). Windows 11 + PowerShell.
- Estructura:
  - `.claude-plugin/`: `plugin.json` y `marketplace.json` (plugin en la raíz, `source: "./"`).
  - `agents/`: `explorador` (Haiku), `implementador` (Sonnet), `revisor` (Sonnet), `lider-proyecto` (Opus).
  - `skills/`: `lider`, `map`, `scan` (patrones en `scan/references/patrones.md`).
- Cómo usar: `/lider [objetivo]` activa el líder; `/map` y `/map check` mantienen este archivo; `/scan skills` audita extensiones.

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

## Alternativas descartadas
- Agentes y skills en el chat de claude.ai: no existen allí; solo en Claude Code.

## Próximos pasos
- [ ] Publicar la v1.3.0, actualizar el plugin y probar `/lider` en una sesión nueva.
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

## Historial
- 2026-11-25: Agentes, `/map`, plugin y repo público (D-1 a D-9); `/scan skills` v1.1.0 (D-10) y primer escaneo sin riesgos críticos.
- 2026-11-26: Limpieza de duplicados (D-12 a D-16); v1.2.0 con revisión por tarea y `/map check`; datos del PC fuera del repo (D-17).
- 2026-11-27: `/lider` (D-18); v1.3.0 del equipo y de `/map` (D-19, D-20).

## Archivo
- D-4 (agentes en `~/.claude/agents/`) y D-6 (sin copia de proyecto): sustituidas por D-7 y D-9.
