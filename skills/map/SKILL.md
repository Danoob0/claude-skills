---
name: map
description: Crea o actualiza ROADMAP.md, el registro del proyecto con las decisiones tomadas y evaluadas, el estado actual y los próximos pasos, y lo carga en el contexto del proyecto para no tener que releer el código en cada sesión. Úsala cuando el usuario escriba /map. Úsala también AUTOMÁTICAMENTE, sin que la pidan, cuando el proyecto no tenga ROADMAP.md y sea lo bastante grande para que releerlo sea caro (más de ~40 archivos de código o documentación, varias sesiones de trabajo sobre él, o una conversación con varias decisiones de diseño), y cada vez que se tome, cambie o descarte una decisión en un proyecto que ya tiene ROADMAP.md.
argument-hint: "[check | nota opcional: decisión o novedad a registrar]"
---

# /map: ROADMAP del proyecto

El objetivo es **ahorrar tiempo y tokens**: ROADMAP.md es la memoria del proyecto. En cada sesión se lee ese archivo en lugar de volver a explorar el código y la documentación.

## Regla principal
- **Si ROADMAP.md existe, es la fuente de verdad.** Léelo primero y no vuelvas a explorar el proyecto para reconstruir el contexto. Abre otros archivos solo si la tarea lo exige y el ROADMAP no lo responde.
- **Mantenlo al día.** Cada decisión tomada, alternativa evaluada o descartada, cambio de alcance o hito completado se apunta en cuanto ocurre, no al final.

## Ubicación
- `ROADMAP.md` va en la raíz del proyecto, que es la raíz del repositorio git o, si no hay repositorio, el directorio de trabajo.

## Procedimiento

### A) No existe ROADMAP.md: crearlo
1. **Reúne el contexto de la forma más barata posible.** Por orden de preferencia:
   - Lo que ya se ha hablado en la conversación.
   - `README`, `CLAUDE.md`, el manifiesto del proyecto (`package.json`, `pyproject.toml`, etc.) y `git log --oneline -30` si hay repositorio.
   - Si hace falta recorrer muchos archivos, delega la lectura en el subagente `explorador` (Haiku). Pídele un resumen con: propósito, estructura, stack, estado y decisiones visibles en el código. No leas tú el proyecto entero.
2. **Escribe ROADMAP.md con la plantilla de abajo.** Pon solo hechos confirmados. Lo que deduzcas va marcado como `(supuesto)`.
3. **Conéctalo al contexto del proyecto** (ver la sección C).
4. **Avisa al usuario** en 1-2 líneas de que se ha creado y qué contiene.

### B) Ya existe ROADMAP.md: actualizarlo
1. Lee ROADMAP.md, y **solo** ese archivo.
2. Incorpora las novedades de la conversación o la nota que acompañe a `/map`:
   - Una decisión nueva va a **Decisiones tomadas**, con fecha, motivo y alternativas.
   - Una opción evaluada que no se eligió va a **Alternativas descartadas**, con el motivo.
   - Una decisión que cambia no se borra: se marca `~~antigua~~ → sustituida por D-n` y se añade la nueva.
   - Actualiza **Estado actual**, **Próximos pasos** y **Preguntas abiertas**.
   - Añade una línea al **Historial**.
3. Edita con cambios puntuales (Edit). No reescribas el archivo entero.
4. Comprueba que la conexión con CLAUDE.md sigue en pie (sección C).
5. **Comprueba si la documentación sigue al día con el código** (solo con `/map check`, o si han pasado más de ~20 commits desde la última actualización):
   - Lista con `git log --since=<Última actualización> --name-only` los archivos que han cambiado desde la fecha del ROADMAP.
   - Contrasta esos cambios con **Contexto técnico** y **Estado actual**: rutas, comandos, stack y archivos que ya no existen o no se mencionan.
   - Si hay que leer más de unos pocos archivos, delega la comparación en `explorador` (Haiku) y pídele solo las discrepancias, con `archivo:línea`.
   - Corrige las discrepancias con cambios puntuales y apunta en el **Historial** «Revisión de desfase: n correcciones». No reescribas las decisiones: si el código contradice una, llévala a **Preguntas abiertas**.

### C) Conectar el ROADMAP al contexto del proyecto
Para que se cargue en cada sesión sin tener que pedirlo, el `CLAUDE.md` de la raíz del proyecto debe contener este bloque. Añádelo si falta y no lo dupliques si ya está. Si no existe `CLAUDE.md`, créalo solo con este bloque:

```markdown
## Roadmap
@ROADMAP.md

- Lee ROADMAP.md antes de explorar el proyecto; no reconstruyas el contexto desde el código si el roadmap ya lo responde.
- Actualiza ROADMAP.md (skill /map) cada vez que se tome, cambie o descarte una decisión, o se complete un hito.
```

## Plantilla de ROADMAP.md

```markdown
# ROADMAP — <nombre del proyecto>

_Última actualización: AAAA-MM-DD_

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
- [ ] ...

## Preguntas abiertas
- ...

## Historial
- AAAA-MM-DD: <novedad en una línea>
```

## Mantenerlo barato
- El objetivo es que no pase de ~150 líneas. Si crece más, resume las entradas antiguas del **Historial** en una sola línea por mes y mueve las decisiones sustituidas a una sección **Archivo** al final, condensadas.
- Escribe frases cortas y concretas, sin volcar código ni texto copiado de los documentos.
- Usa fechas absolutas (AAAA-MM-DD), nunca "ayer" o "la semana pasada".
