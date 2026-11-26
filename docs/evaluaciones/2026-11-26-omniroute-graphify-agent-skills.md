# Evaluación: OmniRoute, Graphify y Agent Skills — 2026-11-26

**Objetivo del usuario:** más productividad, menos tokens y mejor organización de las skills en Claude Code.
**Método:** búsqueda de los repos canónicos (skill `find-skills`) y auditoría estática con el procedimiento de `/scan skills`. Se clonó cada repo en un directorio temporal y no se ejecutó ni instaló nada.

| Herramienta | Repo canónico (commit revisado) | Veredicto |
|---|---|---|
| OmniRoute | `diegosouzapw/OmniRoute` v3.8.55 (2026-11-26) | ❌ **No instalar** |
| Graphify | `Graphify-Labs/graphify` (= `safishamsi/graphify`) v0.9.120 | 🟡 **Solo por proyecto, en repos grandes** |
| Agent Skills (Addy Osmani) | `addyosmani/agent-skills` v0.6.18 | 🟡 **No entero; como mucho 2-3 skills sueltas** |
| Agent Skills (Vercel) | `vercel-labs/agent-skills` | ⚪ Solo si trabajas con React/Next/Vercel |

Hay muchos forks y espejos con el mismo README (`Maratsr11/OmniRoute1`, `Nectrion/graphify`, mirrors en Gitee…). Instala solo desde los repos de la tabla. El paquete PyPI de Graphify se llama `graphifyy` (con dos «y»); el propio proyecto avisa de que otros paquetes `graphify*` no son suyos.

---

## 1. OmniRoute — no instalar

**Qué es:** un gateway local (`localhost:20128`) que se pone entre Claude Code y los modelos. Promete enrutar entre unos 394 proveedores, con fallback a modelos gratuitos y compresión de prompts del 15 al 95 %.

**Por qué no encaja:**
- **Riesgo para tu cuenta de Claude.** Uno de sus proveedores es «Claude Code (OAuth): servir modelos Claude a través de una cuenta de Claude Code». El README también anuncia «TLS stealth», saltarse bloqueos («AI blocked → 3-level proxy») y compartir una suscripción entre un equipo. Reutilizar las credenciales de la suscripción Pro/Max fuera de Claude Code va contra las condiciones de uso de Anthropic y puede llevar al bloqueo de la cuenta.
- **No ahorra con suscripción.** Con Pro/Max no pagas por token. La «reducción de tokens» de OmniRoute consiste en mandar las peticiones a otros modelos (más baratos o gratis) o en comprimir el prompt con «Caveman/RTK», y eso cambia lo que recibe el modelo. Claude Code ya hace caché de prompts y compactación por su cuenta.
- **Ya tienes el enrutado por modelo.** D-1 reparte el trabajo entre Haiku, Sonnet y Opus con agentes nativos, sin proxy y sin terceros.
- **Superficie de ataque enorme.** Son unos 30 700 archivos, 105 dependencias y un `postinstall` que ejecuta `npm rebuild better-sqlite3`. Además, el proxy ve todo tu código y tus prompts. Hay otro script de instalación de npm, `prepare`, que lanza `husky` si está presente. Por tamaño no se pudo auditar entero (ver Límites).
- **Promoción comercial dentro del README:** banners de patrocinadores y enlaces a `cheaperinference.com` con `utm`.

**Hallazgos /scan:** Alto (código de terceros que se ejecuta al instalar, con red y shell; proxy MITM de todo el tráfico). Medio (credenciales de terceros guardadas en local, aunque estén cifradas).

**Solo tendría sentido** si algún día usas la API de Anthropic de pago por uso **y** quieres mandar tareas triviales a modelos de otros proveedores. Aun así, lo haría en una máquina o contenedor aparte, nunca con tu cuenta de suscripción.

---

## 2. Graphify — útil, pero solo por proyecto y en repos grandes

**Qué es:** una skill `/graphify` más una CLI en Python que construye un grafo de conocimiento del repo. El código se analiza con tree-sitter (AST) sin coste de LLM, y los documentos e imágenes los procesa el modelo. Genera `graphify-out/GRAPH_REPORT.md` y `graph.json`. Dice consumir 71,5 veces menos tokens por consulta que leer los archivos en bruto. Es su propia medición, sobre un corpus mixto.

**A favor:**
- En repos grandes (cientos de archivos) responde a preguntas de arquitectura sin releer el código. Es la misma filosofía que `/map`, pero automática y a nivel de código.
- Sin telemetría por defecto: el registro de consultas está desactivado salvo que lo actives. Licencia MIT, dependencias razonables (networkx, numpy, tree-sitter…), sin binarios.
- Tiene `graphify install --project` y desinstalación limpia de sus hooks.

**En contra (lo que hace al instalarse):**
- Añade **hooks `PreToolUse`** en `Bash|Grep` y `Read|Glob`, además de un `SessionStart` (matcher `compact`). Es decir, se ejecutan antes de **cada** lectura y búsqueda, con unos 170 ms y un timeout de 10 s. Inyectan recordatorios («consulta el grafo») como `additionalContext`, que también consumen tokens.
- Escribe una sección en `CLAUDE.md`. Con instalación global la escribe en `~/.claude/CLAUDE.md`, que se carga en **todos** los proyectos.
- Su descripción es muy agresiva («Use for any question about a codebase…»), así que se autoactiva aunque no haga falta. Choca con la regla de `/map` («si ROADMAP existe, es la fuente de verdad»).
- La primera construcción del grafo cuesta tokens si hay muchos documentos (el código no).
- Ofrece su servicio de pago Graphify Cloud: un aviso tras la 1.ª, 5.ª y 20.ª construcción, solo en terminal interactiva. Se desactiva con `GRAPHIFY_NO_CTA=1`.

**Hallazgos /scan:** Medio (hooks que se ejecutan sin preguntar en las cuatro herramientas más usadas). Bajo (descripción que fuerza la autoactivación, versión sin fijar en las instrucciones de instalación).

**Recomendación:**
- **No** en este repo, que tiene unos 10 archivos Markdown: el ROADMAP ya cubre su contexto.
- **Sí, por proyecto,** en repos de código grandes (por ejemplo `E:\SMC_LOG200\` si tiene mucho código). Fija la versión:
  ```powershell
  pip install graphifyy==0.9.120
  cd E:\SMC_LOG200
  graphify install --project      # hooks y CLAUDE.md solo en ese proyecto
  ```
- Cuando convivan, deja `ROADMAP.md` para decisiones y estado y `GRAPH_REPORT.md` para la estructura del código.

---

## 3. Agent Skills (Addy Osmani) — no entero

**Qué es:** un plugin con 26 skills (spec, planning, TDD, debugging, code review, security, performance, ADRs, CI/CD…), 5 agentes y 10 comandos. Licencia MIT, sin hooks activos: los scripts de `hooks/` no se registran solos. Sin binarios. Los únicos `curl` son peticiones HEAD opcionales del caché SDD.

**Por qué no entero:**
- **Coste fijo de contexto.** Sus descripciones suman unos 10 600 caracteres, unos **2 700 tokens en cada sesión**, solo en el listado de skills.
- **Se solapa con lo que ya tienes.** Superpowers ya cubre brainstorming, writing-plans, TDD, systematic-debugging y requesting/receiving-code-review. Audit-suite tiene seguridad, rendimiento, accesibilidad y frontend. Claude Code trae `/code-review`, `/simplify` y `/security-review`. Con dos skills para lo mismo, el enrutado se vuelve ambiguo y a veces se cargan las dos. Eso es lo contrario de «mejor organización».
- Sus 5 agentes (code-reviewer, security-auditor…) no siguen tu reparto por modelo (D-1).

**Lo que sí aporta y no tienes:** `context-engineering`, `spec-driven-development`, `documentation-and-adrs` y `interview-me`. Si quieres alguna, cópiala a mano dentro de tu plugin `equipo-modelos`, revisada y adaptada, en lugar de instalar las 26.

**Hallazgos /scan:** ninguno Alto o Crítico. Bajo: el volumen y el solapamiento.

## 4. Agent Skills (Vercel)

Son 9 skills de React, Next.js, React Native y despliegue en Vercel. Audit-suite ya incluye `vercel-react-best-practices` y `web-design-guidelines`. El repo trae `.zip` empaquetados junto a las carpetas: el instalador no los ejecuta, pero `/scan` los marcaría como binarios. Solo vale la pena si trabajas con ese stack.

---

## Qué sí mejoraría tus tres objetivos (sin instalar nada de terceros)
1. **Pasar `/scan skills` a modelo barato:** el inventario y el grep, a `explorador` (ya está previsto en la skill).
2. **Revisar duplicados entre plugins instalados.** Por ejemplo, superpowers frente a audit-suite frente a `/code-review`, quedándote con un único dueño por tarea. Cada skill sobrante cuesta tokens en cada sesión.
3. **Graphify por proyecto** solo donde haya mucho código (punto 2).

## Límites del análisis
- Es estático: no sustituye a un antivirus ni garantiza la seguridad.
- OmniRoute (unos 30 700 archivos) no se pudo leer entero. Se revisaron el `postinstall`, `setup-claude`, el README y la superficie de instalación.
- No se ejecutó ningún benchmark: las cifras de ahorro (71,5x, 15-95 %) son de los propios autores.
- Lo que haga cada paquete en el PyPI o el npm publicados puede diferir del código de GitHub revisado.
