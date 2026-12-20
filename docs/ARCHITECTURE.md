# Bridge · Architecture

> Updated 2026-12-20 to describe the app as built. Each choice has a dated entry in [DECISIONS.md](DECISIONS.md); the numbers in brackets (D01, D17…) point to them.

## 1. Principles

1. **Hexagonal architecture, organised by entity first, then by layer** (D01). Every entity (user, access, profile, coaching…) owns three layers and nothing else:
   - `controllers/` → **inbound** adapters: Forge resolvers, Rovo actions, scheduled triggers, queue consumers.
   - `services/` → **the whole business layer**: pure domain, use cases and ports (interfaces).
   - `infrastructure/` → **outbound** adapters: Forge SQL, Jira and JSM APIs, Teamwork Graph, LLM.
2. **Dependency rule** inside an entity: `controllers → services ← infrastructure`. Services only know the **ports** they define; infrastructure implements them. A controller never talks to infrastructure, and a service never imports `@forge/*`.
3. **Between entities**: an entity may use another entity's **services**. It must never import another entity's `controllers` or `infrastructure`. No cycles.
4. **Authorization lives in the backend** (D08): every controller goes through a *guard* before calling a service. The UI only hides things, it never protects them.
5. **Minimal personal data** (D06): Bridge stores traits, reasons and counters. It never stores the analysed text.
6. **Bridge advises, it does not evaluate** (D07): no rankings, scores or comparisons of people.
7. **Strict TypeScript** in the backend (no `any`) (D02). The frontend is TypeScript too, because it shares DTO types with the backend.
8. All code, documentation and UI text are in **English** (D03).

## 2. Repository layout

```
manifest.yml
src/                                   # backend (Forge functions, TypeScript)
  index.ts                             # exports the handlers referenced by the manifest
  container.ts                         # the only composition root: builds adapters and services
  migrations.ts                        # SQL schema migrations, run on install, upgrade and hourly
  shared/                              # shared kernel
    domain/                            # errors, access roles
    controllers/guards/                # require-user, access guards (Bridge admin, JSM agent)
    infrastructure/                    # avatar URLs, migration runner
  user/                                # who am I, effective access (site admin, JSM agent desks)
  access/                              # which Jira groups are Bridge admins and Bridge users
  profile/                             # DISC profile: traits, scores, state, manual edit, assessment
  customer/                            # JSM customers directory (infrastructure only; reuses profile services)
  coaching/                            # Rovo action: advice from the profile and the style matrix
  progress/                            # My progress: consultation counters (own data only)
  analysis/                            # automatic analysis: text sources, analyzer, resumable job
  settings/                            # AI analysis on or off, and which sources are read
    (each one: controllers/  services/  infrastructure/)
static/frontend/                       # Custom UI (React + Vite + TypeScript + Atlaskit)
shared/contracts/<entity>/             # DTO types shared by backend and frontend
resource/agent/prompts/                # prompt of the Bridge Coach agent
test/<entity>/                         # mirrors src/
docs/
```

Inside each entity: `services/domain/` holds pure code, `services/ports/` holds the interfaces, `services/*.service.ts` holds the use cases.

**Enforcement**: `dependency-cruiser` runs in `npm run lint` with these rules: services never import controllers, infrastructure or `@forge/*`; controllers never import infrastructure; infrastructure never imports controllers or use-case services; an entity never imports another entity's controllers or infrastructure (the shared kernel is the exception); no cycles. The rules were verified with deliberately violating files.

## 3. Forge modules

| Module | Use |
|---|---|
| `jira:globalPage` + `resource` (Custom UI) | Bridge: People, My progress and Settings |
| `jira:projectPage` | A Bridge page in each Jira Service Management project (`displayConditions: projectType service_desk, customer_service`): the customers of that project (D47) |
| `jira:adminPage` | "Bridge access", for Jira administrators only (D33) |
| `function` (resolvers) | Backend of the UI, one `resolver` function |
| `rovo:agent` + `action` | "Bridge Communication Coach" and its two actions, `get-communication-advice` and `log-consultation` (both `GET`) |
| `llm` | Forge LLM, model family `claude` (D17) |
| `sql` (MySQL) | Persistence (D04) |
| `consumer` + queues | `schema-migration-queue` and `analysis-queue` (the analysis is one resumable async job, D18) |
| `trigger` | `installed` and `upgraded` events, to run the migrations |
| `scheduledTrigger` | Hourly migration safety net, and the daily analysis |
| `permissions.scopes` | Jira user and permission scopes, JSM service desk and customer scopes, and Teamwork Graph scopes for issues, comments, users, Confluence pages and Loom videos, with `allowImpersonation` |

No `external` permission is declared: nothing leaves Atlassian's infrastructure, which is what the Runs on Atlassian program asks for.

### Controllers per channel

| Channel | Entry | Identity | Guard |
|---|---|---|---|
| Resolver | Frontend via `invoke` | The user | `require-user`, plus Bridge admin or JSM agent guards where the screen needs them |
| Rovo action | The agent in chat | The user talking to the agent, `context.principal.accountId` (D09) | `require-user` |
| Scheduled / queue | Forge | The app, which then reads the Graph as each person (D20) | Internal code only |

## 4. Entities and services

| Entity | Responsibility | Main ports |
|---|---|---|
| `user` | Who the caller is, and what they may do: site admin, JSM agent desks | `CurrentUserPort`, `SiteAdminPort`, `ServiceDeskAccessPort` |
| `access` | The access policy: which Jira groups are Bridge admins and which are users, with Jira's default groups, and the organization administrators as admins, as the starting point (D32–D36, D53) | `AccessPolicyRepository`, group directory |
| `profile` | List and edit profiles, automatic or manual mode, the forced-choice assessment, state, guidance | `ProfileRepository`, `PersonDirectoryPort`, `AnalysisResetPort` |
| `customer` | JSM customers limited to the desks where the caller is an agent, only portal customers (D29); the same `ProfileService` works on them under other resolver names | `PersonDirectoryPort` (JSM adapter) |
| `coaching` | Receiver and author profiles, the style matrix, the five suggestion types | uses `profile` services |
| `progress` | Consultation counters, monthly trend, by receiver colour, improvements (own data only) | `ConsultationRepository`, `ReceiverNamesPort` |
| `analysis` | Read new texts per person and source, analyse, blend into the profile, track runs | `TextSourcePort[]`, `TraitAnalyzerPort`, `AnalysisStateRepository`, `AnalysisQueuePort` |
| `settings` | AI analysis on or off, which sources are connected | `SettingsRepository` |

The **domain** is plain TypeScript, tested without mocks:
- Every profile shares **200 points among 12 traits, 1 to 33 each**; a colour score is the sum of its three traits (D27).
- **Predominant** colour: the highest, plus any other over the average within 10 points; none when balanced. Colours over the average without being predominant are *above average* (D28, D30).
- **State**: NO DATA → LEARNING → STABLE by the number of weighted texts, with thresholds in constants (D22).
- **Mode** (D26): a profile is **automatic** (the analysis builds it) or **manual** (set by hand, never analysed); never a blend. What was analysed before it went manual is kept aside and restored if it goes back.

## 5. Infrastructure adapters

### 5.1 Text sources (`TextSourcePort`, entity `analysis`)
Each source is an adapter returning pages of `TextItem`s for one person, behind the same port. An admin connects them in Settings; one that is not connected is never read (D21, D42).

| Adapter | Origin | Default |
|---|---|---|
| Jira comments (`standard`) | Teamwork Graph: work items the person reported, is assigned to, or viewed in the last 30 days, then `jiraWorkItemComments`, keeping the person's own | On |
| Jira Service Management comments (`service`) | The same adapter, restricted to service projects | Off |
| Confluence pages | Teamwork Graph: `atlassianUserContent` with the CREATED role; a page weighs less than a comment | Off |
| Loom transcripts | Teamwork Graph: the videos the person created (`atlassianUserCreatedLoomVideos`); only the transcript is read | Off |

### 5.2 Teamwork Graph
- API in **preview**: `api.asUser(accountId).requestTeamworkGraph(...)`. Curated queries return at most **25** items per page, and there is no curated query for "comments written by a user", so the Jira source walks work items and filters by author.
- Every object type needs its own **scope**, and a missing one returns empty without an error. Results are filtered by the permissions of the person the call acts as.
- The Graph limits the call rate, so reads are spaced by 300 ms and a rate-limited call waits and retries (3, 6, 12 and 24 seconds).
- **Known problem**: since 2026-12-06 role-based queries made from Forge sometimes answer "not implemented yet" on `cypherQueryV2`, for some people or a whole run, and it changes from run to run. The run goes on with what it can read. See `docs/spikes/twg.md` and D52.

### 5.3 Background identity
A scheduled job has no user and the Graph cannot run as the app (D11). Bridge uses **`asUser(accountId)` with `allowImpersonation` on the Graph scopes**, so each person's texts are read as that person and only what they may see is returned (D20). When the Graph does not allow that (customers, accounts outside the organization), the run falls back to the admin who switched AI analysis on, and sees only what that admin can see.

### 5.4 The analysis job (D18)
- One resumable async job on the `analysis-queue`. It works within a time budget, stops before the 15-minute function limit, saves where it was (`analysis_cursor`) and queues the next step. A lease stops two runs from working at once.
- The daily scheduled trigger and the "Run now" button (Bridge admins only) enqueue the same job.
- A text is never analysed twice (`processed_text`, with the id of what was read and never the text).

### 5.5 Trait analyzer (`TraitAnalyzerPort`)
`ForgeLlmTraitAnalyzer` calls Forge LLM with a Claude Haiku model, asks for how strongly each of the 12 traits shows in a batch of texts with a short reason per colour, and validates the answer before it is turned into points. The text lives in memory only while it is analysed. Usage is logged as token counts, never as text.

### 5.6 Persistence
Forge SQL (MySQL). Tables, by entity: `profile`, `profile_change`, `profile_source_text` (profile); `consultation`, `consultation_suggestion` (progress); `access_policy` (access); `settings` (settings); `analysis_cursor`, `processed_text`, `analysis_run`, `analysis_lease` (analysis). Repositories sit behind ports, and each entity owns its tables. Schema changes are migrations run on install and upgrade, with an hourly safety net because a minor deploy does not trigger the upgrade event.

### 5.7 Jira and JSM
`SiteAdminPort` asks Jira for the caller's `ADMINISTER` permission, and `ServiceDeskAccessPort` lists the desks where the caller is an agent. `PersonDirectoryPort` has two adapters: Jira users (active, human accounts) and JSM portal customers. Listings return at most 500 people and 200 customers per project, and say so when there are more (D51).

## 6. Frontend (Custom UI)

- **React + Vite + TypeScript**, `@forge/bridge` (`invoke`, `view`). One API module per entity in `src/api/`, each calling resolvers and narrowing the result once.
- **Atlaskit wherever a component exists** (D02); only what does not exist is drawn by hand.

| Design piece | Component |
|---|---|
| Tab navigation | `@atlaskit/tabs` |
| People and Customers table | `@atlaskit/dynamic-table` |
| Search | `@atlaskit/textfield` |
| Colour filter, actions | `@atlaskit/button` |
| Trait sliders, 1 to 33 points each | `@atlaskit/range` |
| Dialogs and panels | `@atlaskit/modal-dialog`, `@atlaskit/drawer` |
| Avatar | `@atlaskit/avatar` |
| Predominant style and state chips | `@atlaskit/lozenge` |
| AI toggle and source switches | `@atlaskit/toggle` |
| Notices | `@atlaskit/section-message` |
| Loading and empty | `@atlaskit/spinner`, `@atlaskit/empty-state` |
| Layout, type and colour | `@atlaskit/primitives`, `@atlaskit/heading`, `@atlaskit/tokens` |
| **Custom** | DISC wheel (SVG), confidence meter, the My progress charts |

- DISC colours are constants; everything else uses Atlassian tokens. There is no `@atlaskit/css-reset` (D40).
- The profile has three states (NO DATA, LEARNING, STABLE). The screens show them as a **confidence**: Low under 3 weighted texts, Medium from 3, High from 10, where the AI stops changing the profile; a manual profile shows "Manual" (D41).

## 7. Testing

| Level | What | Tool |
|---|---|---|
| Domain | Scoring, predominant colour, states, blending | Vitest, no mocks |
| Services | Use cases with in-memory fakes of the ports | Vitest |
| Guards and controllers | Role × endpoint matrix, including **denial** cases | Vitest |
| Infrastructure | Pure parts of the adapters (mappers, parsers, weights) | Vitest |
| Static | Types, ESLint and the layer rules | `npm run typecheck`, `npm run lint` |
| Manual | Clean install and a real analysis on a development site | `forge deploy` + install |
