# Bridge · Architecture

> Draft v2 (2026-12-03). Items marked **[VERIFY]** are hypotheses to be closed by the spikes (see `PLAN.md`).

## 1. Principles

1. **Hexagonal architecture, organised by entity first, then by layer.** Every entity (user, profile, coaching…) owns three layers and nothing else:
   - `controllers/` → **inbound** adapters: Forge resolvers, Rovo actions, scheduled triggers, queue consumers.
   - `services/` → **the whole business layer**: pure domain, use cases and ports (interfaces).
   - `infrastructure/` → **outbound** adapters: Forge SQL/KVS, Jira and JSM APIs, Teamwork Graph, LLM.
2. **Dependency rule** inside an entity: `controllers → services ← infrastructure`. Services only know the **ports** they define; infrastructure implements them. A controller never talks to infrastructure, and a service never imports `@forge/*`.
3. **Between entities**: an entity may use another entity's **services** (public API). It must never import another entity's `controllers` or `infrastructure`. Avoid cycles.
4. **Authorization lives in the backend**: every controller goes through a *guard* before calling a service. The UI only hides things, it never protects them.
5. **Minimal personal data**: store traits, reasons and counters. Never store the analysed text.
6. **Strict TypeScript** in the backend (`strict`, no `any`). The frontend is TypeScript too, because it shares DTO types with the backend.
7. All code, documentation and UI text are in **English**.

## 2. Repository layout

```
manifest.yml
src/                                   # backend (Forge functions, TypeScript)
  index.ts                             # exports the handlers referenced by the manifest
  container.ts                         # composition root: builds adapters and services
  shared/                              # shared kernel
    domain/                            # errors, common value types
    controllers/guards/                # require-user (later: require-site-admin, require-jsm-agent)
  user/                                # current user and Jira user directory
    controllers/                       # who-am-i.resolver.ts
    services/                          # who-am-i.service.ts, domain/, ports/
    infrastructure/                    # jira-current-user.adapter.ts
  profile/                             # DISC profile: traits, scores, state, history, manual edit
    controllers/  services/  infrastructure/
  coaching/                            # Rovo agent actions, style-combination matrix, consultations
    controllers/  services/  infrastructure/
  progress/                            # KPIs per user (own data only)
    controllers/  services/  infrastructure/
  customer/                            # JSM customers (later phase)
    controllers/  services/  infrastructure/
  analysis/                            # automated analysis: text sources, analyzer, ingestion (last phase)
    controllers/  services/  infrastructure/
  settings/                            # AI analysis toggle and source status (last phase)
    controllers/  services/  infrastructure/
static/frontend/                       # Custom UI (React + Vite + TypeScript + Atlaskit)
shared/contracts/<entity>/             # DTO types shared by backend and frontend
test/<entity>/                         # mirrors src/
seed/                                  # reproducible demo data
docs/
```

Inside each entity: `services/domain/` holds pure code, `services/ports/` holds the interfaces, `services/*.service.ts` holds the use cases.

**Enforcement**: `dependency-cruiser` runs in `npm run lint` with these rules: services never import controllers, infrastructure or `@forge/*`; controllers never import infrastructure; infrastructure never imports controllers or use-case services; an entity never imports another entity's controllers or infrastructure (the shared kernel is the exception); no cycles. The rules were verified with deliberately violating files.

## 3. Forge modules

| Module | Use |
|---|---|
| `jira:globalPage` + `resource` (Custom UI) | Bridge: People, My progress and, later, Customers and Settings |
| `function` (resolvers) | UI backend |
| `rovo:agent` + `rovo:action` | "Bridge Coach" agent and its actions |
| `scheduledTrigger` + `@forge/events` (queue) | Background analysis (last phase) |
| `sql` (Forge SQL) or KVS/Entities | Persistence **[VERIFY]** |
| `permissions.scopes` | Today only `read:jira-user`. Later: Jira, Confluence, JSM and Teamwork Graph scopes (`read:graph:user:atlassian`, `read:graph:issue:jira`, `read:graph:page:confluence`; the scope for comments and conversations **[VERIFY name]**) |

### Controllers per channel

| Channel | Entry | Identity | Guard |
|---|---|---|---|
| Resolver | Frontend via `invoke` | User | `require-user` now; role guards in the permissions phase |
| Rovo action | The agent in chat | The user talking to the agent **[VERIFY action context]** | `require-user` |
| Scheduled / queue | Forge | App (no user) | Internal code only |

## 4. Entities and services

| Entity | Responsibility | Main ports |
|---|---|---|
| `user` | Current user, user directory, effective role (later) | `CurrentUserPort`, `UserDirectoryPort`, `SiteAdminPort` |
| `profile` | Read and edit profiles, manual adjustment, history, *Reset to AI values*, state machine | `ProfileRepository` |
| `coaching` | Receiver and author profiles, style matrix, suggestion types, log each consultation | `ConsultationRepository`, `RelatedWorkPort`; uses `profile` services |
| `progress` | KPIs, weekly trend, by receiver colour, improvements, suggestion types (own data only) | `ConsultationRepository` (read) |
| `customer` | JSM customers limited to the projects where the user is an agent | `ProjectAccessPort`, `CustomerDirectoryPort` |
| `analysis` | Fetch new texts, analyse, apply trait deltas with a reason, change state, create suggestions | `TextSourcePort[]`, `TraitAnalyzerPort`; uses `profile` services |
| `settings` | AI analysis toggle and source status | `SettingsRepository`, `TextSourcePort[]` (status) |

The **domain** is plain TypeScript, tested without mocks: every profile shares 200 points among 12 traits (1–33 each) and a colour score is the sum of its three traits (D27); predominant colours (the highest plus any over the average within 10 points; none when balanced) and above-average colours; states NO DATA → LEARNING → STABLE with thresholds 10 and 40 as constants; "a manual adjustment never changes the state".

## 5. Infrastructure adapters

### 5.1 Text sources (`TextSourcePort`, entity `analysis`)
Goal: **collect as much text per person as possible** without coupling the business layer to a source. Each source is an adapter implementing the same port and returning `TextItem { sourceId, authorId, createdAt, kind, text }`.

| Adapter | Origin | Status |
|---|---|---|
| `JiraCommentsSource` | Teamwork Graph (`jiraWorkItemComments`) or Jira REST | Required |
| `ConfluenceCommentsSource` | Teamwork Graph or Confluence REST | Required |
| `JsmCommentsSource` | JSM REST, customer comments | Required (Customers) |
| `GraphConversationsSource` | Teamwork Graph: Conversation and Message (Slack, Teams) | Only if connectors exist; the test instance may have no chats |
| `GraphLoomSource` | Teamwork Graph: Loom transcripts | Opportunistic |

The status of each source (connected or not) feeds the "Sources the AI reads" list in Settings.

### 5.2 Teamwork Graph (facts from the documentation, 2026-12-03)
- API in **Preview**: `api.asUser().requestTeamworkGraph(...)` in the backend, or `requestTeamworkGraph` from `@forge/bridge` in the frontend. Endpoint `…/gateway/api/graphql/twg`.
- **New apps must use curated queries or saved Cypher queries** (raw `cypherQuery` is not available). Curated queries return at most **25** items per page (`first`, `after`).
- Useful curated queries: `jiraWorkItemComments(id, since)`, `atlassianUserAssignedJiraWorkItems`, `atlassianUserReportedJiraWorkItems`, `confluencePageContributors`, `atlassianUserCreatedLoomVideos`. **There is no curated query for "comments written by a user"**: either walk work items and filter by author, or register a saved Cypher query **[VERIFY]**.
- Saved Cypher queries are registered by hand in the Query Builder by a contributor of the app; they take ~1 minute to propagate and their `queryKey` is stored in configuration.
- Every object type needs its own **scope** (including intermediate ones in a traversal). **A missing scope does not raise an error: results come back empty.** This must be detected and shown in Settings.
- Results are filtered by the authenticated user's permissions (`asUser`).
- **Installing with Teamwork Graph scopes requires an organization administrator.**
- "Runs on Atlassian" (no egress) is recommended. That favours **Forge LLM** over an external LLM.

### 5.3 Background identity **[VERIFY — Spike 0]**
The documentation only shows `asUser` for the Graph, and a scheduled job has no user. Plan:
- **A (if `asApp` is supported)**: the scheduled job walks the Graph as the app.
- **B (otherwise)**: analysis is triggered by a user (opening Bridge, a "Refresh" button or an agent action) and uses that user's `asUser`; the scheduled job only covers Jira, Confluence and JSM through REST with `asApp`. The Graph filters by permissions, which also fits privacy.

### 5.4 Trait analyzer (`TraitAnalyzerPort`)
- `ForgeLlmAnalyzer`: asks for trait deltas with a reason, output validated as JSON (zod). **[VERIFY availability and cost]**
- `HeuristicAnalyzer`: lexicon and simple metrics (length, questions, data, greetings). Fallback and deterministic tests.
- Selected by configuration; if the LLM fails, analysis degrades without breaking.

### 5.5 Persistence
v0 tables (Forge SQL): `profile`, `trait_score`, `profile_change`, `suggestion`, `consultation`, `consultation_suggestion`, `ingest_cursor`, `processed_text` (source identifier and date only, never the text), `setting`. Repositories sit behind ports so storage can move to KVS without touching services. Each entity owns its tables.

### 5.6 Jira and JSM
`ProjectAccessPort` answers whether someone is a site admin (`mypermissions` with `ADMINISTER`) and in which JSM projects they are an agent **[VERIFY routes]**. `UserDirectoryPort` and `CustomerDirectoryPort` list users and JSM customers.

## 6. Frontend (Custom UI)

- **React + Vite + TypeScript**, `@forge/bridge` (`invoke`, `view`).
- **Atlaskit wherever a component exists**; only what does not exist is custom-drawn.

| Design piece | Component |
|---|---|
| Tab navigation | `@atlaskit/tabs` |
| People and Customers table | `@atlaskit/dynamic-table` |
| Search | `@atlaskit/textfield` |
| Colour filter | `@atlaskit/button` (toggle) or `@atlaskit/select` |
| Edit side panel | `@atlaskit/drawer` |
| Trait sliders, 1–33 points each, 200 in total | `@atlaskit/range` |
| Avatar | `@atlaskit/avatar` |
| Predominant colour and state chips | `@atlaskit/lozenge` / `@atlaskit/tag` |
| AI toggle | `@atlaskit/toggle` |
| Congratulations and notices | `@atlaskit/section-message`, `@atlaskit/banner` |
| Loading, empty, error | `@atlaskit/spinner`, `@atlaskit/empty-state` |
| Bars by colour and suggestion types | `@atlaskit/progress-bar` with custom colour, or SVG |
| Layout and spacing | `@atlaskit/primitives`, `@atlaskit/tokens` |
| **Custom** | DISC wheel (SVG), confidence meter, weekly trend bars |

- DISC colours are constants (`#F4A3A0 #F7D774 #9FD3A8 #8EC1E6`) with the dark text from the design for contrast. Everything else uses Atlassian tokens, with light and dark themes in sync.
- The design shows confidence (Low/Medium/High) while the model has states (NO DATA/LEARNING/STABLE). Mapping: `NO DATA` = 0 texts and no manual adjustment; `LEARNING` = a manual adjustment exists or fewer than 40 texts; `STABLE` = 40 texts or more. Until the analysis phase, profiles are only NO DATA or LEARNING.
- Exact Atlaskit package and component names **[VERIFY]** when building each screen: some may have been renamed.

## 7. Testing

| Level | What | Tool |
|---|---|---|
| Domain | Scoring, predominant colour, states, thresholds | Vitest, no mocks |
| Services | Use cases with in-memory fake ports | Vitest |
| Guards and controllers | Role × endpoint matrix, including **denial** cases | Vitest |
| Infrastructure | Repositories against local SQL or a mock; clients with recorded responses | Vitest |
| Frontend | Custom components (wheel, meter) and main flows | Vitest + Testing Library |
| Manual | Clean install and real analysis in the demo instance | Checklist in `PLAN.md` |
