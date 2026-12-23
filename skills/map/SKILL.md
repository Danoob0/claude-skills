---
name: map
description: Crea o actualiza ROADMAP.md, el registro del proyecto con las decisiones tomadas y evaluadas, el estado actual y los próximos pasos, y lo carga en el contexto del proyecto para no tener que releer el código en cada sesión. Úsala cuando el usuario escriba /map. Úsala también AUTOMÁTICAMENTE, sin que la pidan, cuando el proyecto no tenga ROADMAP.md y sea lo bastante grande para que releerlo sea caro (más de ~40 archivos de código o documentación, varias sesiones de trabajo sobre él, o una conversación con varias decisiones de diseño), y cada vez que se tome, cambie o descarte una decisión en un proyecto que ya tiene ROADMAP.md.
argument-hint: "[check | nota opcional: decisión o novedad a registrar]"
---

# /map: ROADMAP del proyecto

El objetivo es **ahorrar tiempo y tokens**: ROADMAP.md es la memoria del proyecto. En cada sesión se lee ese archivo antes de explorar, para no repasar el proyecto entero.

## Regla principal
- **Si ROADMAP.md existe, léelo primero.** Es la referencia para las decisiones y su porqué, y evita explorar el proyecto entero para reconstruir el contexto. **Para lo que hace el código, manda el código**: antes de cambiar algo, abre los archivos afectados, y si contradicen al ROADMAP, corrige el ROADMAP.
- **Mantenlo al día.** Cada decisión tomada, alternativa evaluada o descartada, cambio de alcance o hito completado se apunta en cuanto ocurre, no al final.

## Ubicación
- `ROADMAP.md` va en la raíz del proyecto, que es la raíz del repositorio git o, si no hay repositorio, el directorio de trabajo.

## Procedimiento

### A) No existe ROADMAP.md: crearlo
1. **Reúne el contexto de la forma más barata posible.** Por orden de preferencia:
   - Lo que ya se ha hablado en la conversación.
   - `README`, `CLAUDE.md`, el manifiesto del proyecto (`package.json`, `pyproject.toml`, etc.) y `git log --oneline -30` si hay repositorio.
   - Si hace falta recorrer muchos archivos, delega la lectura en el subagente `equipo-modelos:explorador` (Haiku). Pídele un resumen con: propósito, estructura, stack, estado y decisiones visibles en el código. No leas tú el proyecto entero.
2. **Escribe ROADMAP.md con la plantilla de abajo.** Pon solo hechos confirmados. Lo que deduzcas va marcado como `(supuesto)`. Aplica la regla de privacidad (ver **Mantenerlo barato y seguro**).
3. **Conéctalo al contexto del proyecto** (ver la sección C).
4. **Avisa al usuario** en 1-2 líneas de que se ha creado y qué contiene.

### B) Ya existe ROADMAP.md: actualizarlo
1. Lee ROADMAP.md, y **solo** ese archivo.
2. Incorpora las novedades de la conversación o la nota que acompañe a `/map`:
   - Una decisión nueva va a **Decisiones tomadas**, con fecha, motivo y alternativas.
   - Una opción evaluada que no se eligió va a **Alternativas descartadas**, con el motivo.
   - Una decisión que cambia no se borra: se marca `~~antigua~~ → sustituida por D-n` y se añade la nueva.
   - Actualiza **Estado actual** y **Preguntas abiertas**.
   - Un paso completado **sale** de **Próximos pasos** y queda como una línea en el **Historial**. No acumules casillas `[x]`.
   - Algo aprendido que no se deduce del código (una trampa, un comando raro, un orden de pasos obligatorio) va a **Lecciones**, que nunca se archiva.
   - El **Historial** recoge hechos, no repite decisiones: si el hecho es una decisión, basta con citarla, `(D-n)`.
3. Edita con cambios puntuales (Edit). No reescribas el archivo entero. Actualiza la cabecera con la fecha y el commit actual (`git rev-parse --short HEAD`).
4. Comprueba que la conexión con CLAUDE.md sigue en pie (sección C).
5. **Comprueba si la documentación sigue al día con el código** (con `/map check`, o si han pasado más de ~20 commits desde el de la cabecera):
   - Lista con `git diff --name-only <commit de la cabecera>..HEAD` los archivos que han cambiado. Si la cabecera no tiene commit, usa `git log --since=<fecha> --name-only`.
   - Contrasta esos cambios con **Contexto técnico** y **Estado actual**: rutas, comandos, stack y archivos que ya no existen o no se mencionan. Revisa siempre esas dos secciones aunque no haya commits nuevos: son las que más se quedan viejas.
   - Si hay que leer más de unos pocos archivos, delega la comparación en `equipo-modelos:explorador` (Haiku) y pídele solo las discrepancias, con `archivo:línea`.
   - Corrige las discrepancias con cambios puntuales y apunta en el **Historial** «Revisión de desfase: n correcciones». No reescribas las decisiones: si el código contradice una, llévala a **Preguntas abiertas**.

### C) Conectar el ROADMAP al contexto del proyecto
Para que se cargue en cada sesión sin tener que pedirlo, el `CLAUDE.md` de la raíz del proyecto debe contener este bloque. Añádelo si falta y no lo dupliques si ya está. Si no existe `CLAUDE.md`, créalo solo con este bloque:

```markdown
## Roadmap
@ROADMAP.md

- Lee ROADMAP.md antes de explorar el proyecto. Si contradice al código, manda el código: corrige el roadmap.
- Actualiza ROADMAP.md (skill /map) cada vez que se tome, cambie o descarte una decisión, o se complete un hito.
```

## Plantilla de ROADMAP.md

```markdown
# ROADMAP — <nombre del proyecto>

_Última actualización: AAAA-MM-DD · commit <hash corto>_

## Objetivo
<1-3 frases: qué es el proyecto y para qué sirve>

## Estado actual
- Fase: <idea / diseño / desarrollo / pruebas / producción>
- Hecho: <hitos completados>
- En curso: <lo que se está haciendo ahora>

## Contexto técnico
- Stack: <lenguajes, frameworks, servicios>
- Estructura: <carpetas clave y su función, 1 línea cada una>
- Cómo ejecutar / probar: <comandos>

## Decisiones tomadas
| ID | Fecha | Decisión | Motivo | Alternativas evaluadas |
|---|---|---|---|---|
| D-1 | AAAA-MM-DD | ... | ... | ... |

## Alternativas descartadas
- <opción>: <por qué se descartó> (relacionada con D-n)

## Próximos pasos
- [ ] ...  (solo pendientes; lo hecho pasa al Historial)

## Preguntas abiertas
- ...

## Lecciones
- <trampa o paso obligatorio que no se deduce del código, en una línea>

## Historial
- AAAA-MM-DD: <hecho en una línea, o (D-n)>
```

## Mantenerlo barato y seguro
- **Límite: ~6 KB** (se carga en cada sesión; mídelo en bytes, no en líneas). Si crece más, resume las entradas antiguas del **Historial** en una sola línea por mes y mueve las decisiones sustituidas o ya asentadas a `ROADMAP-archivo.md`, que no se carga en cada sesión; deja en ROADMAP.md un enlace normal, sin `@`.
- Cada celda de la tabla de decisiones es una frase corta. El detalle está en el código o en git, no aquí.
- Escribe frases cortas y concretas, sin volcar código ni texto copiado de los documentos.
- **Privacidad:** si el repositorio tiene un remoto público (`git remote -v`, y `gh repo view --json visibility` si está disponible), no escribas rutas locales del PC, nombres de usuario, correos ni nombres de proyectos privados. Usa rutas genéricas (`~/.claude/...`, `%LOCALAPPDATA%\...`).
- Usa fechas absolutas (AAAA-MM-DD), nunca "ayer" o "la semana pasada".
