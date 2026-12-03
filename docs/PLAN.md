# Bridge · Plan de implementación (Codegeist 2026)

> Estado: **v2, pendiente de confirmación**. No hay código todavía.
> Fuentes: [Bridge definition](https://one-atlas-aklz.atlassian.net/wiki/spaces/Bridge/pages/10354695/Bridge+definition) (v1, 2026-12-01) · [mock-up](https://claude.ai/artifact/G1nsarJuaDbJcamSMmsotd) (People, Person, Progress, Settings) · [Devpost](https://codegeist2026.devpost.com/) · [documentación de Teamwork Graph](https://developer.atlassian.com/platform/teamwork-graph/).
> Arquitectura: ver [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Objetivo y calendario

Ganar **Codegeist 2026 · Apps for Business Teams** con **Bridge**: app Forge para Jira y JSM con un agente Rovo que adapta los mensajes de cada persona al perfil DISC de quien los recibe. Los perfiles se afinan con texto del Teamwork Graph.

Bonus a los que optamos: **Best Agents** y **Best apps with Teamwork Graph integration** (1.500 $ cada uno).

| Hito | Fecha |
|---|---|
| Hoy | jue 3 dic |
| **Entrega interna (objetivo)** | **mié 16 dic** |
| Fecha límite oficial | mar 22 dic (la definición menciona las 12:00 PST) |

Quedan **10 días laborables** hasta el 16 (3, 4, 7–11 y 14–16). Los fines de semana (5–6 y 12–13) son reserva, no capacidad planificada. Del 17 al 22: **solo correcciones**, sin funcionalidades nuevas.

### Qué puntúa el jurado (20 % cada criterio)

| Criterio | Qué implica para Bridge |
|---|---|
| Implementación técnica: ¿funciona de verdad, no un único camino hardcodeado? | Datos reales del Graph, permisos en backend, estados NO DATA/LEARNING/STABLE reales |
| Diseño: ¿producto completo y coherente? | Seguir el mock-up con Atlaskit; estados vacíos, de carga y de error cuidados |
| Impacto: ¿problema y audiencia reales? | Narrativa de soporte, ventas y managers; "Bridge nunca evalúa a nadie" |
| Innovación | Coaching por **combinación** de estilos (quien escribe × quien recibe) |
| Presentación: vídeo <5 min, flujo de punta a punta | El guion del vídeo condiciona el alcance |

**Entregables de Devpost**: enlace de instalación para el jurado · vídeo <5 min público en YouTube · categoría y bonus · explicación del uso de Forge · formulario enviado.

## 2. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Arquitectura | Hexagonal con `controllers` / `services` / `infrastructure` (ver ARCHITECTURE.md) |
| Backend | TypeScript estricto |
| Frontend | Custom UI con React + Vite. Recomiendo **TypeScript** (comparte los tipos de DTO con el backend); si prefieres JavaScript, el coste es perder esa comprobación |
| Componentes | Atlaskit siempre que exista; a medida solo la rueda DISC, el medidor de confianza y las barras de tendencia |
| Almacenamiento | Cualquier variante de Forge Storage o API de Jira, detrás de puertos. Propuesta: Forge SQL **[VERIFICAR]** |
| Datos de prueba | Probablemente solo comentarios, sin chats. El diseño admite más fuentes, pero la demo no depende de ellas |
| Recogida de texto | **Todo lo que se pueda por persona**, mediante adaptadores de fuente intercambiables (Jira, Confluence, JSM, y Graph: conversaciones y Loom si están conectados) |
| Diseño | Mock-up como **orientación**, no como copia exacta |

Nota de alcance: se recoge el máximo de texto para **perfilar y aconsejar**, como dice la definición ("Bridge nunca escribe por ti ni evalúa a nadie"; sin rankings ni notas). Si la idea de "evaluar" es otra, conviene aclararlo antes de F3, porque cambia el producto.

## 3. Lo que dice la documentación del Teamwork Graph (2026-12-03)

Detalle en ARCHITECTURE.md §5.2. Lo que cambia el plan:

1. **Preview.** El esquema puede cambiar con 1 mes de aviso.
2. **Solo consultas curadas o Cypher guardadas** para apps nuevas. Las curadas devuelven **máximo 25 por página**, y no hay una de "comentarios escritos por un usuario" (sí `jiraWorkItemComments` por work item).
3. **Cada tipo de objeto necesita su scope y, si falta, devuelve vacío sin error.** Hay que detectarlo y enseñarlo en Settings.
4. **Instalar con scopes de Teamwork Graph exige ser administrador de la organización.** Riesgo directo para el enlace de instalación del jurado (ver riesgos).
5. **`asUser` está documentado; `asApp` no.** Un job programado no tiene usuario. Hay dos planes (ARCHITECTURE.md §5.3) y el Spike 0 decide.
6. Se recomienda "Runs on Atlassian" (sin egress). Eso favorece Forge LLM frente a un LLM externo.

## 4. Diseño: qué aporta cada pantalla

| Pantalla | Contenido del mock-up | Notas para la implementación |
|---|---|---|
| **People** | Buscador, filtro por color, tabla con las cuatro puntuaciones, color predominante y confianza; panel lateral con rueda y rasgos 0–10 | Atlaskit `dynamic-table`, `drawer` y `range`. La rueda se actualiza al mover un rasgo |
| **Detalle de persona** | Rueda, tarjetas de puntuación, "Recomendado al escribir a X", rasgos, *Reset to AI values*, historial de cambios | El mock-up también prevé una sugerencia de la IA aceptable o descartable |
| **My progress** | Aviso "Solo tú ves esta página"; felicitación tras 3 mensajes sin cambios; 3 KPIs (consultas, sugerencias por mensaje, mensajes sin cambios); tendencia semanal (8 semanas); por color del receptor, primer mes frente a último; "Dónde más mejoraste"; tipos de sugerencia más frecuentes | NICE TO HAVE. Los datos salen de `consultation` y `consultation_suggestion`, siempre del propio usuario |
| **Settings** | Toggle "AI tuning" con texto de estado; lista "Sources the AI reads" con Conectada/No conectada | La lista se calcula con las fuentes y scopes que devuelven datos, no es fija |
| **Customers** | **No existe en el mock-up** | Reutilizar el diseño de People; hay que diseñarla en F1 con el mismo patrón |

El mock-up también muestra la insignia "AI tuning on for everyone" en la cabecera, que enlaza a Settings.

## 5. Preguntas abiertas

| # | Pregunta | Impacto | Propuesta por defecto |
|---|---|---|---|
| 1 | **Cuántas personas trabajan y con qué dedicación** | Reparto de fases en paralelo | Asumir 2 personas; ajustar el calendario |
| 2 | **¿Quién es administrador de la organización** en la instancia de demo y en la del jurado? | Instalación con scopes del Graph | Confirmar en F0 |
| 3 | ¿Forge LLM disponible y con crédito? | Afinado con IA | `TraitAnalyzer` con respaldo heurístico |
| 4 | Los 8 personajes de demo siguen "Por definir" | Calidad de la demo | Definirlos en F0 (el mock-up ya trae 10 nombres) |
| 5 | ¿Frontend en TypeScript o JavaScript? | Fidelidad de tipos | TypeScript |
| 6 | Umbrales 10/40 textos, regla de los 10 puntos y 3 rasgos por color están "por validar" | Lógica de negocio | Constantes en código |

## 6. Fases

Cada fase termina con algo demostrable. El orden prioriza el camino del vídeo.

### F0 · Cimientos y spikes — jue 3 y vie 4 dic
- [ ] Responder las preguntas 1, 2 y 4 de la sección 5.
- [x] App Forge `bridge` creada en el Developer Space **Alvaro** (plantilla `jira-global-page-custom-ui`, runtime `nodejs24.x`, id `e71a6bd9-4561-4704-9589-3ef2958c9131`). Node 22.23.4 requerido por la CLI.
- [x] Repo: estructura de ARCHITECTURE.md, TypeScript estricto, Vitest, ESLint, `dependency-cruiser` con las reglas de capas, `CLAUDE.md`. (Pendiente: CI mínima, README propio, `git init`.)
- [x] `forge deploy -e development` de un `globalPage` con Custom UI (React 18 + Vite + Atlaskit) y un resolver `whoAmI` que pasa por controller → service → infrastructure.
- [ ] `forge install` en un sitio de Jira y comprobar que la página muestra el nombre del usuario (**falta decidir el sitio**).
- [ ] **Spike 0 · Teamwork Graph** (resultado en `docs/spikes/twg.md`):
  - `echo` con `requestTeamworkGraph`; scopes reales y consentimiento de administrador de la organización.
  - ¿Se puede leer comentarios por autor (curada, Cypher guardada o recorriendo work items)? ¿`asApp` en un job?
  - Qué devuelve `Conversation`/`Message` si hay conectores.
- [ ] **Spike 1 · LLM**: Forge LLM (disponibilidad y coste) y decisión sobre el respaldo heurístico.
- [ ] **Spike 2 · Permisos**: admin del sitio, agente de JSM por proyecto, listado de clientes de JSM, identidad del usuario dentro de una action de Rovo.
- [ ] Spike de Atlaskit: confirmar paquetes y versiones de los componentes de ARCHITECTURE.md §6.
- [ ] Definir los 8 personajes y el **guion del vídeo** (de él sale la lista de escenas imprescindibles).
- **Salida**: ADR corto con las decisiones y plan de F1–F5 reajustado.

### F1 · Perfiles y People (camino crítico) — lun 7 a mié 9 dic
- [ ] `services/domain`: rasgos, puntuaciones, color predominante, estados, umbrales. **Tests primero.**
- [ ] `infrastructure/storage`: migraciones y repositorios. `services/ports` con las interfaces.
- [ ] `ProfileService`, `AccessService` y guards (`require-user`, `require-site-admin`, `require-jsm-agent`) con tests de denegación.
- [ ] Controllers de People y de Customers.
- [ ] UI: pestañas, tabla, buscador, filtro por color, panel lateral con sliders y rueda en vivo, estado "sin datos".
- [ ] Detalle de persona (rueda, tarjetas, rasgos, historial, *Reset to AI values*) y ejemplos de configuración por color.
- [ ] Diseño de la pestaña Customers.
- **Salida**: instalación nueva con perfiles fijados a mano, rueda en vivo y permisos comprobados.

### F2 · Agente de coaching (bonus Best Agents) — mar 8 a jue 10 dic
- [ ] `rovo:agent` "Bridge Coach": instrucciones (nunca reescribe, sin juicios, explica dónde chocan los estilos).
- [ ] Actions: `get-profile` (receptor y autor), `find-related-work` (Graph), `log-consultation`.
- [ ] `CoachingService` con la matriz de 4×4 de estilos y los 5 tipos de sugerencia como enumeración cerrada.
- [ ] Casos límite: receptor o autor en NO DATA, receptor ambiguo, borrador vacío.
- **Salida**: "voy a escribir a Marta…" en el chat de Rovo y respuesta útil con datos reales.

### F3 · Afinado con IA y Teamwork Graph (bonus TWG) — mié 9 a vie 11 dic
- [ ] Puerto `TextSourcePort` y adaptadores de Jira, Confluence y JSM; los de Graph (conversaciones, Loom) detrás de la misma interfaz.
- [ ] Ingesta incremental con cursor e idempotencia (`processed_text` sin guardar texto).
- [ ] `TraitAnalyzerPort`: `ForgeLlmAnalyzer` y `HeuristicAnalyzer`.
- [ ] `TuningService`: NO DATA → LEARNING a los 10 textos → STABLE a los 40; el ajuste manual no cambia el estado; sugerencias en STABLE con aceptar/descartar.
- [ ] Disparo del afinado según el plan A o B del Spike 0.
- [ ] Settings: toggle (solo Bridge admin, en backend) y lista de fuentes con detección de scopes que faltan.
- [ ] Customers: comentarios de clientes de JSM.
- **Salida**: perfiles que cambian solos con su motivo en el historial.

### F4 · Progreso y pulido — vie 11 a lun 14 dic (NICE TO HAVE hasta que F1–F3 estén sólidas)
- [ ] `ProgressService` y pantalla My progress siguiendo el mock-up, solo con datos propios.
- [ ] Felicitación del agente tras 3 mensajes sin sugerencias.
- [ ] Estados vacíos, carga y error; accesibilidad (contraste, foco, tamaño de objetivo); tema claro y oscuro.

### F5 · Demo, entrega y presentación — lun 14 y mar 15 dic; envío mié 16 dic
- [ ] `seed/` reproducible: 8 personajes con comentarios en Jira y Confluence y clientes de JSM con tickets. **El script básico se empieza el 9 de dic**, porque el afinado necesita datos reales para probarse.
- [ ] Cuentas de prueba con permisos limitados para el jurado, enlace de instalación y README de jurado.
- [ ] Instalación limpia en un sitio vacío (escenario "sin datos").
- [ ] Grabar el vídeo (<5 min): problema → People → coaching rojo→verde → perfil afinado con motivo → permisos de agente de JSM → cierre. Subirlo a YouTube en público.
- [ ] Texto de Devpost: requisito técnico, categoría y bonus (Agents y TWG).
- [ ] Ensayo de punta a punta el 15 y congelar el código.
- [ ] **Envío el 16.**

### Reserva — 17 a 22 dic
Solo para imprevistos y correcciones. No se añade funcionalidad.

## 7. Riesgos

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| **El jurado no puede instalar** porque los scopes del Graph exigen administrador de la organización | Alta | Alto | Dar al jurado acceso a **nuestra instancia de demo** con cuentas de prueba (ya previsto en la definición); explicarlo en el README; Spike 2 y pregunta 2 en F0 |
| `asApp` no disponible para el Graph en jobs | Media | Alto | Plan B: afinado disparado por usuario y REST con `asApp` en segundo plano |
| No hay forma de listar comentarios por autor con consultas curadas | Media | Alto | Recorrer work items y filtrar por autor, o registrar una Cypher guardada; límite de 25 por página implica paginar |
| Un scope no concedido devuelve vacío sin error | Alta | Medio | Comprobación explícita de cada fuente y aviso en Settings |
| API en Preview: cambios de esquema | Baja | Medio | Cliente aislado en `infrastructure/teamwork-graph`; respuestas grabadas en tests |
| Forge LLM no disponible o con coste | Media | Medio | `HeuristicAnalyzer` de respaldo |
| Solo hay comentarios y no chats | Alta | Bajo | El diseño admite más fuentes, pero la demo no depende de ellas |
| Datos de demo poco creíbles | Media | Alto | Personajes con estilos marcados; comprobar que el afinado converge a su color |
| 10 días laborables para 5 fases | Alta | Alto | F4 es opcional; la arquitectura se valida desde el día 1 con un "hello" de extremo a extremo |
| Percepción de "perfilar personas" | Media | Medio | Sin rankings ni notas; solo se guardan rasgos y contadores; toggle de IA |

## 8. Criterios de aceptación

- [ ] Instalación nueva: perfiles NO DATA, ajuste manual y agente funcionando.
- [ ] Instancia de demo: perfiles afinados con motivo en el historial y coaching con datos del Graph.
- [ ] Ningún permiso depende solo de la interfaz (tests de denegación en People, Customers, Settings y My progress).
- [ ] `dependency-cruiser` en CI sin violaciones de capas.
- [ ] Dominio y servicios con tests (≥80 % de cobertura en esas capas).
- [ ] Vídeo <5 min, público, cubre el flujo completo y los dos bonus.
- [ ] Enlace de instalación y cuentas del jurado probados desde una cuenta externa.

## 9. Siguiente paso

Confirmar el plan y responder las preguntas 1, 2 y 4. Se empieza por **F0**, que es lo que más reduce el riesgo, sobre todo el Spike 0 del Teamwork Graph.
