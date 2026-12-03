# Bridge · Arquitectura

> Borrador v1 (2026-12-03). Lo marcado con **[VERIFICAR]** es una hipótesis que se cierra en los spikes de F0 (ver `PLAN.md`).

## 1. Principios

1. **Arquitectura hexagonal** con tres capas, y nada más:
   - `controllers/` → adaptadores de **entrada**: resolvers de Forge, actions de Rovo, scheduled triggers y consumidores de cola.
   - `services/` → **toda la capa de negocio**: dominio puro, casos de uso y puertos (interfaces).
   - `infrastructure/` → adaptadores de **salida**: Forge SQL/KVS, API de Jira y JSM, Teamwork Graph, LLM.
2. **Regla de dependencias**: `controllers → services ← infrastructure`. Los servicios solo conocen los **puertos** que ellos mismos definen; `infrastructure` los implementa. Un controller nunca habla con infraestructura, y un servicio nunca importa `@forge/*`.
3. **La autorización vive en el backend**: cada controller pasa por un *guard* antes de llamar al servicio. La interfaz solo oculta cosas, nunca protege.
4. **Mínimo dato personal**: se guardan rasgos, motivos y contadores. No se guarda el texto analizado.
5. **TypeScript estricto en el backend** (`strict`, sin `any`). El frontend también en TypeScript, porque comparte los tipos de los DTO con el backend.

## 2. Estructura del repositorio

```
manifest.yml
src/                              # backend (Forge functions, TypeScript)
  index.ts                        # exporta los handlers que referencia el manifest
  container.ts                    # raíz de composición: instancia adaptadores y servicios
  controllers/
    resolvers/                    # people, customers, progress, settings
    rovo/                         # actions del agente de coaching
    jobs/                         # scheduled trigger y consumidores de cola (afinado)
    guards/                       # require-user, require-site-admin, require-jsm-agent
    dto/                          # validación de entrada (zod) y mapeo a contratos
  services/
    domain/                       # puro: rasgos, puntuación, color predominante,
                                  # estado del perfil, umbrales, matriz de estilos
    ports/                        # interfaces: ProfileRepository, TextSourcePort,
                                  # TraitAnalyzerPort, ProjectAccessPort, SettingsRepository...
    profile.service.ts
    tuning.service.ts             # ingesta + afinado + estabilización + sugerencias
    coaching.service.ts           # consejos y registro de consultas
    progress.service.ts
    settings.service.ts
    access.service.ts             # roles: admin, usuario, agente de JSM
  infrastructure/
    storage/                      # migraciones y repositorios (Forge SQL)   [VERIFICAR]
    jira/                         # Jira REST, JSM REST, permisos, usuarios
    teamwork-graph/               # cliente GraphQL y consultas guardadas
    llm/                          # ForgeLlmAnalyzer y HeuristicAnalyzer
static/frontend/                  # Custom UI (React + Vite + TypeScript + Atlaskit)
shared/contracts/                 # tipos de DTO compartidos backend ↔ frontend
seed/                             # datos de demo reproducibles
docs/
```

**Enforcement**: `dependency-cruiser` (o `eslint-plugin-boundaries`) en CI con estas reglas: `services` no importa de `controllers` ni de `infrastructure`; `controllers` no importa de `infrastructure`; `@forge/*` solo se importa desde `controllers` e `infrastructure`.

## 3. Módulos de Forge

| Módulo | Uso |
|---|---|
| `jira:globalPage` + `resource` (Custom UI) | Bridge: People, Customers, My progress, Settings |
| `function` (resolvers) | Backend de la interfaz |
| `rovo:agent` + `rovo:action` | Agente "Bridge Coach" y sus acciones |
| `scheduledTrigger` + `@forge/events` (cola) | Afinado periódico en segundo plano |
| `sql` (Forge SQL) o KVS/Entities | Persistencia **[VERIFICAR]** |
| `permissions.scopes` | Jira, Confluence, JSM y Teamwork Graph (`read:graph:user:atlassian`, `read:graph:issue:jira`, `read:graph:page:confluence`; el scope de comentarios y conversaciones **[VERIFICAR nombre]**) |

### Controllers por canal

| Canal | Entrada | Identidad | Guard |
|---|---|---|---|
| Resolver | Frontend vía `invoke` | Usuario | `require-user`; `require-site-admin` en Settings; `require-jsm-agent` en Customers |
| Action de Rovo | El agente en el chat | Usuario que habla con el agente **[VERIFICAR contexto de la action]** | `require-user` |
| Scheduled / cola | Forge | App (sin usuario) | Solo código interno |

## 4. Servicios y puertos

| Servicio | Responsabilidad | Puertos que usa |
|---|---|---|
| `ProfileService` | Leer y editar perfiles, ajuste manual, historial, restablecer a valores de la IA | `ProfileRepository`, `PersonDirectoryPort` |
| `TuningService` | Traer textos nuevos, analizar, aplicar deltas con motivo, pasar de estado, crear sugerencias | `TextSourcePort[]`, `TraitAnalyzerPort`, `ProfileRepository`, `SettingsRepository` |
| `CoachingService` | Perfil del receptor y del autor, matriz de estilos, tipos de sugerencia, registrar la consulta | `ProfileRepository`, `RelatedWorkPort`, `ConsultationRepository` |
| `ProgressService` | KPIs, tendencia semanal, por color del receptor, mejoras, tipos de sugerencia (solo del propio usuario) | `ConsultationRepository` |
| `SettingsService` | Toggle de IA y estado de las fuentes | `SettingsRepository`, `TextSourcePort[]` (estado) |
| `AccessService` | Rol efectivo y proyectos de JSM donde se es agente | `ProjectAccessPort`, `SiteAdminPort` |

El **dominio** (`services/domain`) es TypeScript puro y se prueba sin mocks: puntuación = media de rasgos × 10; color predominante (empate a <10 puntos); estados NO DATA → LEARNING → STABLE con umbrales 10 y 40 en constantes; "el ajuste manual nunca cambia el estado".

## 5. Adaptadores de infraestructura

### 5.1 Fuentes de texto (`TextSourcePort`)
Objetivo: **recoger todo el texto que se pueda de cada persona**, sin acoplar el negocio a una fuente. Cada fuente es un adaptador que implementa el mismo puerto y devuelve `TextItem { sourceId, authorId, createdAt, kind, text }`.

| Adaptador | Origen | Estado |
|---|---|---|
| `JiraCommentsSource` | Teamwork Graph (`jiraWorkItemComments`) o Jira REST | Imprescindible |
| `ConfluenceCommentsSource` | Teamwork Graph o Confluence REST | Imprescindible |
| `JsmCommentsSource` | JSM REST, comentarios de clientes | Imprescindible (Customers) |
| `GraphConversationsSource` | Teamwork Graph: Conversation y Message (Slack, Teams) | Solo si hay conectores; en la prueba puede no haber chats |
| `GraphLoomSource` | Teamwork Graph: Loom (transcripciones) | Oportunista |

El estado de cada fuente (conectada o no) alimenta la lista "Sources the AI reads" de Settings.

### 5.2 Teamwork Graph (hechos de la documentación, 2026-12-03)
- API en **Preview**: `api.asUser().requestTeamworkGraph(...)` en backend, o `requestTeamworkGraph` de `@forge/bridge` en frontend. Endpoint `…/gateway/api/graphql/twg`.
- **Los apps nuevos usan consultas curadas o consultas Cypher guardadas** (el `cypherQuery` en bruto no está disponible). Las curadas devuelven como máximo **25** elementos por página (`first`, `after`).
- Curadas útiles: `jiraWorkItemComments(id, since)`, `atlassianUserAssignedJiraWorkItems`, `atlassianUserReportedJiraWorkItems`, `confluencePageContributors`, `atlassianUserCreatedLoomVideos`. **No hay una curada de "comentarios escritos por un usuario"**: hay que recorrer work items y filtrar por autor, o registrar una Cypher guardada **[VERIFICAR]**.
- Las Cypher guardadas se registran a mano en el Query Builder, siendo contributor de la app; tardan ~1 minuto en propagarse y se guarda la `queryKey` en configuración.
- Cada objeto necesita su **scope** (también los intermedios de un recorrido). **Un scope que falta no da error: devuelve vacío.** Hay que detectarlo y mostrarlo en Settings.
- Los resultados se filtran por los permisos del usuario autenticado (`asUser`).
- **Instalar con scopes de Teamwork Graph exige ser administrador de la organización.**
- Se recomienda ser "Runs on Atlassian" (sin egress). Eso favorece **Forge LLM** frente a un LLM externo.

### 5.3 Identidad en segundo plano **[VERIFICAR — Spike 0]**
La documentación solo muestra `asUser` para el Graph, y un job programado no tiene usuario. Plan:
- **A (si `asApp` está soportado)**: el job programado recorre el Graph con la identidad de la app.
- **B (si no)**: el afinado se dispara con un usuario (al abrir Bridge, botón "Refresh" o acción del agente) y usa su `asUser`; el job programado solo cubre Jira, Confluence y JSM por REST con `asApp`. El Graph filtra por permisos, lo que además encaja con la privacidad.

### 5.4 Analizador de rasgos (`TraitAnalyzerPort`)
- `ForgeLlmAnalyzer`: pide deltas por rasgo con motivo, con salida JSON validada (zod). **[VERIFICAR disponibilidad y coste]**
- `HeuristicAnalyzer`: léxico y métricas simples (longitud, preguntas, datos, saludos). Sirve de respaldo y para tests deterministas.
- Se elige por configuración; si el LLM falla, se degrada sin romper el afinado.

### 5.5 Persistencia
Tablas v0 (Forge SQL): `profile`, `trait_score`, `profile_change`, `suggestion`, `consultation`, `consultation_suggestion`, `ingest_cursor`, `processed_text` (solo identificador de origen y fecha, nunca el texto), `setting`. Repositorios detrás de puertos, para poder cambiar a KVS sin tocar los servicios.

### 5.6 Jira y JSM
Un `ProjectAccessPort` resuelve si alguien es admin del sitio (`mypermissions` con `ADMINISTER`) y en qué proyectos de JSM es agente **[VERIFICAR rutas]**. `PersonDirectoryPort` lista usuarios y clientes de JSM.

## 6. Frontend (Custom UI)

- **React + Vite + TypeScript**, `@forge/bridge` (`invoke`, `view`).
- **Atlaskit siempre que exista componente**; solo lo que no existe se dibuja a medida.

| Pieza del diseño | Componente |
|---|---|
| Navegación por pestañas | `@atlaskit/tabs` |
| Tabla de People y Customers | `@atlaskit/dynamic-table` |
| Buscador | `@atlaskit/textfield` |
| Filtro por color | `@atlaskit/button` (toggle) o `@atlaskit/select` |
| Panel lateral de edición | `@atlaskit/drawer` |
| Sliders de rasgos 0–10 | `@atlaskit/range` |
| Avatar | `@atlaskit/avatar` |
| Chips de color predominante y estado | `@atlaskit/lozenge` / `@atlaskit/tag` |
| Toggle de IA | `@atlaskit/toggle` |
| Felicitación y avisos | `@atlaskit/section-message`, `@atlaskit/banner` |
| Carga, vacío y error | `@atlaskit/spinner`, `@atlaskit/empty-state` |
| Barras por color y tipos de sugerencia | `@atlaskit/progress-bar` con color propio, o SVG |
| Maquetación y espaciado | `@atlaskit/primitives`, `@atlaskit/tokens` |
| **A medida** | Rueda DISC (SVG), medidor de confianza, barras semanales de tendencia |

- Colores DISC como constantes (`#F4A3A0 #F7D774 #9FD3A8 #8EC1E6`), con el texto oscuro del diseño para cumplir contraste. El resto, con tokens de Atlassian y tema claro/oscuro sincronizado.
- El diseño muestra la confianza (Baja/Media/Alta) y el modelo tiene estados (NO DATA/LEARNING/STABLE). Correspondencia: `NO DATA` = 0 textos sin ajuste manual; `LEARNING` = hay ajuste manual o <40 textos; `STABLE` = ≥40 textos.
- Nombres exactos de paquetes y componentes de Atlaskit **[VERIFICAR]** al montar el esqueleto: algunos pueden haberse renombrado.

## 7. Pruebas

| Nivel | Qué | Herramienta |
|---|---|---|
| Dominio | Puntuación, predominante, estados, umbrales | Vitest, sin mocks |
| Servicios | Casos de uso con puertos falsos en memoria | Vitest |
| Guards y controllers | Matriz de roles × endpoint, con casos de **denegación** | Vitest |
| Infraestructura | Repositorios contra SQL local o mock; clientes con respuestas grabadas | Vitest |
| Frontend | Componentes propios (rueda, medidor) y flujos principales | Vitest + Testing Library |
| Manual | Instalación limpia y afinado real en la instancia de demo | Lista en `PLAN.md` F5 |
