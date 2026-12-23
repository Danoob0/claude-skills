# ROADMAP — Claude Skills

_Última actualización: 2026-12-23 · sobre el commit 52243c7_

## Objetivo
Plugin de Claude Code (`equipo-modelos`) que asigna cada tarea al modelo adecuado y lleva el seguimiento de cada proyecto con poco gasto de tokens.

## Estado actual
- Publicado en https://github.com/Danoob0/claude-skills (público, `main`): v1.10.0 y `superpowers` 7.0.2-claude-skills.1.
- En la rama `ajustes-opus-5.6`, sin publicar: v1.11.0 y `superpowers` 7.1.0-claude-skills.1 (D-32 a D-35).

## Contexto técnico
- Stack: Markdown con frontmatter; mods en TSX. Windows 11 + PowerShell.
- `.claude-plugin/`: `plugin.json` y `marketplace.json` (`source: "./"`).
- `agents/`: `explorador` (Haiku), `implementador` y `revisor` (Sonnet), `lider-proyecto` (Opus).
- `hooks/` + `types/`: panel de uso (`register.tsx`, `usage.ts`, `prices.ts`) y botón «Mejorar» (`mejorar.ts`, `mejorar-rewrite.ts`). Un plugin admite un solo módulo de hooks.
- `mcp/`: binarios net48 de `tia`, `robo` y `sw`. Para actualizarlos: recompilar en origen y copiar `bin\Release\net48` sin `.pdb`.
- `plugins/superpowers/`: fork con cambios propios (lista en el README). LF obligatorio.
- `skills/`: `lider`, `map`, `scan`, `ver-video`.
- Probar: `claude plugin validate .` y `claude plugin test .`.

## Decisiones vigentes
Tabla completa hasta D-31, con motivos y alternativas: [ROADMAP-archivo.md](ROADMAP-archivo.md).

- D-1, D-26: Haiku lee, Sonnet implementa, Opus coordina; se delegan solo lecturas amplias y se revisan solo cambios no triviales.
- D-5, D-20: `/map` mantiene ROADMAP.md en la raíz, cargado con `@ROADMAP.md`, con un límite de ~6 KB.
- D-7, D-8, D-9: plugin y marketplace en un repo público, sin copias sueltas en `~/.claude`.
- D-11, D-17: en el repo no van `docs/`, rutas del PC ni proyectos privados.
- D-16, D-18: `/lider` solo a petición; en ese modo la delegación la dirige el líder, no `subagent-driven-development`.
- D-22 a D-24, D-29: panel de uso con límites del plan y medidores «te queda».
- D-25: los MCP van como binarios en el plugin.
- D-28: «Mejorar» no envía y no tiene atajo de teclado.
- D-30: licencia MIT, autor sin correo.

| ID | Fecha | Decisión | Motivo | Alternativas |
|---|---|---|---|---|
| D-32 | 2026-12-23 | superpowers 7.1.0; arreglos pequeños sin aprobación previa y TDD sin borrar código | Frenaba cambios pequeños con Opus 5.6 | Desactivarlo; 7.1.0 sin cambios |
| D-33 | 2026-12-23 | v1.11.0: sin aviso al enviar sin mejorar (sustituye esa parte de D-31); se queda «↩ Volver a mi texto» | Salía casi con cada mensaje | Avisar solo en mensajes largos |
| D-34 | 2026-12-23 | El líder delega solo partes grandes e independientes; `writing-plans`, `subagent-driven-development` y `requesting-code-review` ceden ante `/lider` | Delegar todo cuesta más; las reglas chocaban | Mantener la delegación obligatoria |
| D-35 | 2026-12-23 | Si ROADMAP y código se contradicen, manda el código; lo antiguo va a `ROADMAP-archivo.md` | 13 KB en cada sesión | Solo resumir |

## Próximos pasos
- [ ] Pasar `claude plugin test .` en el PC, revisar la rama y publicarla.
- [ ] Ver en la app el panel, «Mejorar» y «Volver a mi texto».
- [ ] Comparar en `/tokens` el gasto antes y después de D-26 y D-34.
- [ ] Probar los MCP en un PC de clase (grupo «Siemens TIA Openness»).
- [ ] Comprobar `/ver-video` y la autoactivación de `/map` en un proyecto grande.

## Preguntas abiertas
- ¿OmniRoute, Graphify y Agent Skills? Propuesta: no; Graphify solo en repos grandes.

## Lecciones
Detalle en el archivo; estas son las que más se repiten.
- Actualizar un plugin: subir la versión, `/plugin marketplace update claude-skills`, `/plugin update <plugin>@claude-skills` y sesión nueva.
- El CLI `claude` no está en el PATH: está en `%LOCALAPPDATA%\Claude-Data\...\claude-code\<versión>\claude.exe`.
- Los agentes se llaman con prefijo (`equipo-modelos:explorador`), y un líder lanzado como subagente no puede delegar.
- Antes de tocar `ver-video`, los mods o los MCP, lee las lecciones del archivo.

## Historial
- 2026-11 a 2026-12-21: v1.1 a v1.10.0 (detalle en el archivo).
- 2026-12-23: revisión para Opus 5.6 (D-32 a D-35).
