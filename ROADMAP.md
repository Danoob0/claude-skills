# ROADMAP — Claude Skills

_Última actualización: 2026-11-26_

## Objetivo
Espacio para configurar y reutilizar agentes y skills de Claude Code. El fin es asignar a cada tarea el modelo adecuado según su dificultad y llevar el seguimiento de cada proyecto con poco gasto de tokens.

## Estado actual
- Fase: desarrollo
- Hecho:
  - Agentes `explorador`, `implementador` y `lider-proyecto`.
  - Skill `/map`.
  - Instalación global de agentes y skill.
  - Proyecto convertido en plugin `equipo-modelos` + marketplace `claude-skills` (D-7).
- Publicado: https://github.com/Danoob0/claude-skills (público, rama `main`).
- Plugin instalado en este PC desde el marketplace; copias globales sueltas eliminadas (D-9).
- En curso: probar los agentes y `/map` desde el plugin en una sesión nueva.

## Contexto técnico
- Stack: archivos Markdown con frontmatter para los agentes y skills de Claude Code. Entorno Windows 11 + PowerShell.
- Estructura:
  - `.claude-plugin/plugin.json` y `marketplace.json`: manifiesto del plugin y del marketplace (plugin en la raíz, `source: "./"`).
  - `agents/`, `skills/map/`: contenido del plugin (fuente de verdad).
- Cómo usar:
  - `/lider [objetivo]` para que el líder dirija la sesión (o, en terminal, `claude --agent equipo-modelos:lider-proyecto`).
  - `/map` (o `/equipo-modelos:map`) para crear o actualizar el ROADMAP; `/map check` para detectar desfase entre el ROADMAP y el código; `/scan skills` para auditar extensiones.

## Decisiones tomadas
| ID | Fecha | Decisión | Motivo | Alternativas evaluadas |
|---|---|---|---|---|
| D-1 | 2026-11-25 | Reparto por modelo: Haiku lee y explora (`explorador`), Sonnet implementa (`implementador`), Opus coordina y revisa (`lider-proyecto`) | No gastar el modelo más caro en leer documentos | Usar Opus para todo |
| D-2 | 2026-11-25 | `explorador` es solo lectura (Read, Glob, Grep, WebFetch, WebSearch) | Evitar cambios accidentales del modelo barato | Darle todas las herramientas |
| D-3 | 2026-11-25 | El líder conserva `Read`; no leer documentos es una instrucción, no un bloqueo | Necesita revisar diffs concretos | Quitarle `Read` |
| D-4 | 2026-11-25 | Agentes instalados a nivel de usuario (`~/.claude/agents/`) | Disponibles en todos los proyectos | Solo a nivel de proyecto |
| D-5 | 2026-11-25 | Skill `/map` global: ROADMAP.md en la raíz, cargado vía `@ROADMAP.md` en el CLAUDE.md del proyecto, autoactivada en proyectos grandes | Leer solo el roadmap en lugar de re-explorar | Generarlo solo a mano |
| D-6 | 2026-11-25 | Borrada la copia de proyecto de los agentes; solo existe la global | Evitar dos versiones divergentes (la de proyecto tendría prioridad) | Mantener ambas copias |
| D-7 | 2026-11-25 | Distribuir agentes y `/map` como plugin en un repo de GitHub que también es marketplace | Usarlos en otros ordenadores y en Claude Code web | Copiar `~/.claude` a mano; commitear `.claude/` en cada proyecto |
| D-8 | 2026-11-25 | Repo público `Danoob0/claude-skills` | Instalar sin autenticación en cualquier máquina y en la web | Repo privado |
| D-9 | 2026-11-25 | Borradas las copias de `~/.claude/agents` y `~/.claude/skills/map`; solo queda el plugin | Evitar agentes y `/map` duplicados | Mantener copias sueltas |
| D-10 | 2026-11-25 | Skill `/scan skills` (v1.1.0): auditoría estática de solo lectura de skills, agentes, plugins, hooks, MCP y permisos; patrones en `skills/scan/references/patrones.md`; informe en `~/.claude/scan-reports/` | Detectar extensiones maliciosas, sobre todo las no oficiales | Usar solo un antivirus; escanear ejecutando el código |
| D-11 | 2026-11-25 | Un proyecto privado que estaba aquí pasa a su propia carpeta fuera del repo, con CLAUDE.md y ROADMAP propios | No mezclar proyectos ni publicarlo en el repo público | Dejarlo aquí excluido del commit |
| D-12 | 2026-11-26 | Desinstalar el plugin `audit-suite` (16 skills) | Escrito para otro proyecto (Orbit, Tauri, Rust, Zustand); coste fijo de tokens y solapado con superpowers y `/code-review` | Mantenerlo entero; quedarse solo con algunas lentes |
| D-13 | 2026-11-26 | Desactivar el plugin `productivity` | Su memoria (`memory/`) y sus tareas (`TASKS.md`) compiten con ROADMAP.md (D-5); sus conectores no conectan | Usarlo en lugar de `/map` |
| D-14 | 2026-11-26 | Humanizar textos: quedarse con `humanize-writing` y desactivar `humanizer` | La mitad de tamaño (14 KB frente a 32 KB), adapta la edición al tipo de texto (técnico, email, legal…) y prohíbe añadir datos | Quedarse con `humanizer` (catálogo de patrones más largo) |
| D-15 | 2026-11-26 | Diseño frontend: quedarse con `frontend-design` (oficial) y desactivar `taste-skill` | `taste-skill` pesa 31 KB más referencias y 11 scripts de Node, y trae un hook `Stop` de hasta 600 s; solo compensa para webs comerciales | Usar las dos; quedarse con `taste-skill` |
| D-16 | 2026-11-26 | `lider-proyecto` dirige la delegación y no usa `superpowers:subagent-driven-development`; se le añade la revisión por tarea con tope de 3 rondas (v1.2.0) | Esa skill reparte con agentes genéricos y se salta `explorador`/`implementador` (D-1); su bucle de revisión sí era útil | Desactivar la skill por permisos; usarla en lugar del líder |
| D-18 | 2026-11-27 | Activar el líder solo a petición, con la skill `/lider` (`disable-model-invocation`), que carga las reglas de `agents/lider-proyecto.md` sin duplicarlas | Escribir «eres el líder» no carga el agente, y un líder lanzado como subagente no puede delegar | Líder por defecto vía `"agent"` en settings.json; solo `--agent` |
| D-17 | 2026-11-26 | En el repo público solo va lo necesario para el plugin y su ROADMAP: sin `docs/`, sin rutas del PC ni nombres de proyectos privados. El historial de git no se reescribe | No exponer datos del PC en un repo público | Dejar solo `.claude-plugin/`, `agents/` y `skills/`; reescribir el historial |

## Alternativas descartadas
- Agentes/skills en el chat de claude.ai: no es posible, porque `.claude/agents` y las skills solo existen en Claude Code. Alternativa manual: un Proyecto en claude.ai y elegir el modelo a mano (D-4).

## Próximos pasos
- [x] Instalar Git y GitHub CLI; `git init` y primer commit.
- [x] Crear el repo público en GitHub y hacer push.
- [x] Sacar del repo el archivo del proyecto privado (D-11).
- [x] Instalar el plugin en este PC y borrar las copias globales sueltas.
- [x] Publicar la v1.1.0 y actualizar el plugin. Aprendido: hay que actualizar el marketplace **y** el plugin (`/plugin update`), y abrir una sesión nueva.
- [x] Primer `/scan skills`: 0 críticos/altos, 2 medios (browser-use `@latest`, find-skills `-y`), 3 bajos. Informe en `~/.claude/scan-reports/2026-11-25.md`. browser-use se mantiene por decisión del usuario.
- [ ] Probar `claude --agent lider-proyecto` en una sesión nueva.
- [ ] Verificar que `/map` se autoactiva en un proyecto grande.
- [ ] Decidir sobre OmniRoute, Graphify y Agent Skills (ver Preguntas abiertas).
- [x] Revisar skills duplicadas entre plugins y dejar un único dueño por tarea (D-12 a D-16).
- [x] En claude.ai (ajustes de plugins): desinstalar `audit-suite`; desactivar `productivity`, `humanizer` y `taste-skill`. Aprendido: no están en `~/.claude/settings.json`; llegan sincronizados desde la cuenta, así que se quitan allí.
- [x] Subir la rama a `main` (fast-forward hasta `6517259`).
- [x] Plugin `equipo-modelos` reinstalado en la v1.2.0. Aprendido: el CLI no está en el PATH; el de la app de escritorio está en `%LOCALAPPDATA%\Claude-Data\...\claude-code\<versión>\claude.exe` y acepta `plugin marketplace update` / `plugin install`.
- [x] Sesión nueva: `/map check` y las reglas 7 y 8 están en la v1.2.0 instalada; `audit-suite`, `productivity`, `humanizer` y `taste-skill` ya no cargan.

## Preguntas abiertas
- ¿Aceptar las recomendaciones de la evaluación del 2026-11-26? Propuesta: OmniRoute no; Graphify solo por proyecto en repos grandes; Agent Skills no (sus 4 skills útiles se solapan con superpowers y `/map`).

## Historial
- 2026-11-25: Creados los 3 agentes y copiados a nivel global; creada la skill `/map`; generado este ROADMAP.
- 2026-11-25: Borrada la copia de proyecto de los agentes (D-6).
- 2026-11-25: Creado el plugin `equipo-modelos` y su marketplace (D-7).
- 2026-11-25: Repo git inicializado y publicado en GitHub como público (D-8).
- 2026-11-25: Plugin instalado en este PC; copias globales borradas (D-9).
- 2026-11-25: Añadida la skill `/scan skills` (D-10), v1.1.0.
- 2026-11-25: Proyecto privado movido fuera del repo (D-11).
- 2026-11-25: Primer `/scan skills` ejecutado; sin riesgos críticos.
- 2026-11-26: Evaluados OmniRoute, Graphify y Agent Skills (auditoría estática con `/scan`); informe entregado al usuario (fuera del repo, D-17).
- 2026-11-26: Revisión de skills duplicadas (D-12 a D-16); `lider-proyecto` v1.2.0 con revisión por tarea.
- 2026-11-26: `/map` gana el paso 5, revisión de desfase con el código (`/map check`), en la v1.2.0.
- 2026-11-26: Borrado `docs/` y quitadas del ROADMAP las rutas del PC y el nombre del proyecto privado (D-17).
- 2026-11-26: Rama de la sesión en la nube fusionada en `main` y subida; pendiente actualizar el plugin y quitar los duplicados en claude.ai.
- 2026-11-26: Comprobado en sesión nueva: plugin v1.2.0 activo y los 4 duplicados fuera.
