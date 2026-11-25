# equipo-modelos

Plugin de Claude Code que asigna cada tarea al modelo adecuado según su dificultad y lleva un ROADMAP del proyecto.

## Contenido
| Componente | Modelo | Función |
|---|---|---|
| `agents/explorador.md` | Haiku | Lectura y búsqueda; solo lectura |
| `agents/implementador.md` | Sonnet | Implementa cambios y ejecuta pruebas |
| `agents/lider-proyecto.md` | Opus | Divide, delega y revisa |
| `skills/map/` | — | `/map`: crea o actualiza `ROADMAP.md` y lo conecta al `CLAUDE.md` del proyecto |

## Instalación (en cualquier ordenador)
Dentro de Claude Code:

```
/plugin marketplace add <usuario>/<repositorio>
/plugin install equipo-modelos@claude-skills
```

Para que el líder dirija la sesión:

```
claude --agent equipo-modelos:lider-proyecto
```

## Claude Code en la web
Las sesiones web solo ven el repositorio del proyecto. Para usar el plugin allí, añádelo al `.claude/settings.json` de cada proyecto:

```json
{
  "extraKnownMarketplaces": {
    "claude-skills": { "source": { "source": "github", "repo": "<usuario>/<repositorio>" } }
  },
  "enabledPlugins": { "equipo-modelos@claude-skills": true }
}
```

## Actualizar
Edita los archivos, sube la versión en `.claude-plugin/plugin.json` y `marketplace.json`, haz push y, en cada ordenador, ejecuta `/plugin marketplace update claude-skills`.
