# Pasos pendientes en el PC (sesión local) — 2026-11-26

Pega este archivo en una conversación nueva de Claude Code abierta **en local**, en la carpeta del repo `claude-skills`.

## Contexto
- En una sesión en la nube se evaluaron OmniRoute, Graphify y Agent Skills y se revisaron las skills duplicadas. El informe está en `docs/evaluaciones/2026-11-26-omniroute-graphify-agent-skills.md` y las decisiones son D-12 a D-16 de `ROADMAP.md`.
- Los cambios están en GitHub, en la rama `claude/omniroute-graphify-agent-skills-qtym75` (3 commits), y **aún no están en `main`**:
  - `agents/lider-proyecto.md`: usa siempre `explorador` e `implementador`, no `subagent-driven-development`; revisa cada tarea con un máximo de 3 rondas.
  - `skills/map/SKILL.md`: paso 5 nuevo, `/map check`, que detecta desfase entre el ROADMAP y el código.
  - Plugin `equipo-modelos` en la **v1.2.0**.

## Pasos
1. **Pasar los cambios a `main`** (en PowerShell, dentro del repo):
   ```powershell
   git fetch origin
   git checkout main
   git pull
   git merge origin/claude/omniroute-graphify-agent-skills-qtym75
   git push
   ```
2. **Actualizar el plugin** (en Claude Code):
   ```
   /plugin marketplace update claude-skills
   /plugin update equipo-modelos
   ```
3. **Limpiar los duplicados** en `/plugin`, pestaña Installed:
   - Desinstalar `audit-suite`: está escrito para otro proyecto (Orbit/Tauri) y tiene 16 skills (D-12).
   - Desactivar `productivity`: compite con el ROADMAP (D-13).
   - Desactivar `humanizer`: se queda `humanize-writing` (D-14).
   - Desactivar `taste-skill`: se queda `frontend-design` (D-15).
   - Si vuelven a aparecer, desactivarlos también en los ajustes de plugins de claude.ai, porque se sincronizan desde la cuenta.
4. **Abrir una sesión nueva** y comprobar:
   - `/map check` aparece y funciona.
   - `claude --agent equipo-modelos:lider-proyecto` arranca con las reglas 7 y 8.
   - `audit-suite`, `productivity`, `humanizer` y `taste-skill` ya no salen en la lista de skills.
5. **Registrar el resultado con `/map`**: marcar como hechos los próximos pasos correspondientes y añadir una línea al Historial.

## No hacer
- No instalar OmniRoute (riesgo para la cuenta de Claude).
- No instalar Graphify de forma global: solo con `graphify install --project` en repos con mucho código.
- No instalar el pack entero de Agent Skills.
