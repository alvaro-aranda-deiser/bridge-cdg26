# Bridge · Implementation plan (Codegeist 2026)

> Status: **v3**. F0 in progress.
> Sources: [Bridge definition](https://one-atlas-aklz.atlassian.net/wiki/spaces/Bridge/pages/10354695/Bridge+definition) (v1, 2026-12-01, written in Spanish) · [mock-up](https://claude.ai/artifact/G1nsarJuaDbJcamSMmsotd) (People, Person, Progress, Settings) · [Devpost](https://codegeist2026.devpost.com/) · [Teamwork Graph docs](https://developer.atlassian.com/platform/teamwork-graph/).
> Architecture: see [ARCHITECTURE.md](ARCHITECTURE.md). Everything in the repo and in the app is in English.

## 1. Goal and calendar

Win **Codegeist 2026 · Apps for Business Teams** with **Bridge**: a Forge app for Jira and JSM with a Rovo agent that adapts each person's messages to the DISC profile of the person who will read them. Profiles are first set by hand, and later refined with text from the Teamwork Graph.

Bonus prizes we aim for: **Best Agents** and **Best apps with Teamwork Graph integration** ($1,500 each).

| Milestone | Date |
|---|---|
| Today | Thu 3 Dec |
| **Internal delivery (target)** | **Wed 16 Dec** |
| Official deadline | Tue 22 Dec (the definition mentions 12:00 PST) |

There are **10 working days** until the 16th (3, 4, 7–11 and 14–16). Weekends (5–6 and 12–13) are reserve, not planned capacity. From 17 to 22 Dec: **fixes only**, no new features.

### What the judges score (20% each)

| Criterion | What it means for Bridge |
|---|---|
| Technical implementation: does it really work, not one hardcoded path? | Real Graph data, backend permissions, real NO DATA/LEARNING/STABLE states |
| Design: a complete, coherent product? | Follow the mock-up with Atlaskit; careful empty, loading and error states |
| Impact: real problem, real audience? | Support, sales and manager narrative; "Bridge never evaluates anyone" |
| Innovation | Coaching by the **combination** of styles (writer × reader) |
| Presentation: video under 5 min, end to end | The video script drives the scope |

**Devpost deliverables**: install link for the judges · public YouTube video under 5 min · category and bonus prizes · explanation of how Forge is used · submitted form.

## 2. Build order (changed in v3)

Decision: **manual first, automation last.**

1. **Manual profiles first.** Profiles are set by hand (since D26, in an explicit manual mode). The coaching agent and the rest of the product work on those profiles.
2. **Permissions next**, before any automated analysis.
3. **Automated analysis with the Teamwork Graph last.**

What I think of it, and the caveats that shape the plan:

- **Good idea.** The manual path is the lowest-risk way to have a complete, demoable product early. The automated path depends on things we have not verified (Graph access, scopes, background identity, LLM), and it is better to discover that with a working product than before one.
- **Keep one thing early: Spike 0 on the Teamwork Graph, timeboxed to half a day in F0.** It does not build anything; it only answers "is it feasible and how". Its answer decides whether the last phase is plan A or B, and whether the jury can install the app (organization admin required).
- **Keep a minimal guard from day one**, even though full permissions come later: every resolver requires an authenticated user, and My progress is scoped to the caller. This costs almost nothing. The full role model (site admin, JSM agent) lands in F3, before anything automatic runs and before anyone outside the team uses the instance. Customers (JSM) and the Settings tab depend on roles, so they move with them.
- **Ports from day one.** Profiles and consultations are written behind ports, so adding text sources and the analyzer later does not rework earlier code.
- **The risk moves to the end.** The Teamwork Graph bonus and a good part of Innovation and Technical implementation ride on the last phase. To protect it, **My progress is the first thing to cut** if we run late, and the analysis has a reduced floor (see F4).

## 3. Decisions taken

The full, dated log (with reasons and open points) is in [DECISIONS.md](DECISIONS.md). This table is a summary.

| Topic | Decision |
|---|---|
| Architecture | Hexagonal, **entity first**, layers below: `src/<entity>/{controllers,services,infrastructure}` (see ARCHITECTURE.md) |
| Backend | Strict TypeScript |
| Frontend | Custom UI with React + Vite + TypeScript, **Atlaskit wherever a component exists**; custom only for the DISC wheel, confidence meter and trend bars |
| Storage | Any Forge Storage variant or the Jira API, behind ports. Proposal: Forge SQL **[VERIFY]** |
| Language | English for docs, code and every UI text |
| Test data | Probably comments only, no chats. The design supports more sources, but the demo does not depend on them |
| Text collection | **As much as possible per person**, through interchangeable source adapters (Jira, Confluence, JSM, and Graph conversations and Loom if connected) |
| Design | The mock-up is **guidance**, not an exact copy |

Scope note: the goal of collecting text is to **profile and advise**, as the definition says ("Bridge never writes for you or evaluates anyone"; no rankings or scores). If "evaluate" meant something else, clarify before F4, because it changes the product.

## 4. What the Teamwork Graph documentation says (2026-12-03)

Details in ARCHITECTURE.md §5.2. What changes the plan:

1. **Preview.** The schema may change with one month's notice.
2. **Only curated or saved Cypher queries** for new apps. Curated queries return **at most 25 per page**, and there is no "comments written by a user" query (there is `jiraWorkItemComments` per work item).
3. **Every object type needs its scope, and a missing one returns empty without an error.** It must be detected and shown in Settings.
4. **Installing with Teamwork Graph scopes requires an organization administrator.** A direct risk for the jury's install link (see risks).
5. **`asUser` is documented; `asApp` is not.** A scheduled job has no user. Two plans (ARCHITECTURE.md §5.3); Spike 0 decides.
6. "Runs on Atlassian" (no egress) is recommended, which favours Forge LLM over an external LLM.

## 5. Design: what each screen contributes

| Screen | Mock-up content | Notes for the implementation |
|---|---|---|
| **People** | Search, colour filter, table with the four scores, predominant colour and confidence; side panel with wheel and the 12 traits in points (D27) | Atlaskit `dynamic-table`, `drawer` and `range`. The wheel updates as a trait moves |
| **Person detail** | Wheel, score cards, "Recommended when writing to X", traits, *Reset to AI values*, change history | The mock-up also anticipates an AI suggestion that can be accepted or dismissed (analysis phase) |
| **My progress** | "Only you can see this page" notice; congratulation after 3 messages with no changes; 3 KPIs (requests, suggestions per message, messages with no changes); weekly trend (8 weeks); by receiver colour, first month vs last; "Where you improved most"; most frequent suggestion types | NICE TO HAVE. Data comes from `consultation` and `consultation_suggestion`, always the caller's own |
| **Settings** | "AI analysis" toggle with status text; "Sources the AI reads" list with Connected / Not connected | Analysis phase. The list is computed from the sources and scopes that actually return data, it is not fixed |
| **Customers** | **Not in the mock-up** | Reuse the People design; to be designed in F3 with the same pattern |

The mock-up also shows an "AI analysis on for everyone" badge in the header that links to Settings (analysis phase).

## 6. Open questions

| # | Question | Impact | Default proposal |
|---|---|---|---|
| 1 | **How many people work on this, and with what dedication?** | Parallel split of phases | Assume 2 people; adjust the calendar |
| 2 | **Who is the organization administrator** of the demo instance and of the jury's instance? | Installing with Graph scopes | Confirm in F0 |
| 3 | Is Forge LLM available, and with credit? | Automated analysis | `TraitAnalyzer` with a heuristic fallback |
| 4 | The 8 demo characters are still "to be defined" | Demo quality | Define them in F0 (the mock-up already has 10 names) |
| 5 | Thresholds 10/40 texts, the 10-point rule and 3 traits per colour are "to validate" | Business logic | Constants in code |

## 7. Phases

Each phase ends with something demoable. The order follows the build order of section 2.

### F0 · Foundations and spikes — Thu 3 and Fri 4 Dec
- [x] Forge app `bridge` created in the Developer Space **Alvaro** (template `jira-global-page-custom-ui`, runtime `nodejs24.x`, id `e71a6bd9-4561-4704-9589-3ef2958c9131`). The CLI needs Node 22.23.4.
- [x] Repo: entity-first hexagonal structure, strict TypeScript, Vitest, ESLint, `dependency-cruiser` with layer rules (verified with deliberately violating files), `CLAUDE.md`.
- [x] `forge deploy -e development` of a `globalPage` with Custom UI (React 18 + Vite + Atlaskit) and a `whoAmI` resolver that goes through controller → service → infrastructure.
- [x] Installed in Jira on `one-atlas-aklz.atlassian.net` (development). **Not yet seen working** (waiting for access to sign in).
- [x] `git init` and own README (first version, to be extended; a judges' README comes in F6). [ ] Pending in the repo: minimal CI.
- [x] **Spike 0 · Teamwork Graph (half a day, timeboxed)** — done, plan B, see `docs/spikes/twg.md`:
  - `echo` with `requestTeamworkGraph`; real scopes and organization-admin consent.
  - Can comments be read by author (curated, saved Cypher or walking work items)? Is `asApp` available in a job?
  - What do `Conversation`/`Message` return if there are connectors?
- [x] **Spike 1 · LLM**: works with Haiku from a job, see `docs/spikes/llm.md` and D17. Heuristic kept as fallback.
- [ ] Atlaskit spike: confirm packages and versions for the components in ARCHITECTURE.md §6.
- [ ] Define the 8 demo characters and the **video script** (it gives the list of essential scenes).
- **Output**: a short ADR with the decisions, and F1–F6 adjusted.

### F1 · Manual profiles and People (critical path) — Mon 7 and Tue 8 Dec
- [x] `profile/services/domain`: traits, scores, predominant colour, states, thresholds. **Tests first.**
- [x] `profile/infrastructure`: Forge SQL migrations and repositories (decision: Forge SQL). [x] `profile/services/ports` with the interfaces.
- [x] `ProfileService` (list with filters, detail, manual trait adjustment with history) tested with in-memory fakes. [x] `require-user` guard on every resolver (full roles come in F3).
- [x] `profile/controllers`: list with search and colour filter, read and save a profile, history, example profiles.
- [x] UI: table, search, colour filter, editor with sliders and live wheel, "no data" state. [ ] Tabs (People / Customers / Settings) come with F3.
- [x] Person detail (wheel, cards, traits, how to write to them, history) and example profiles per colour to fill profiles quickly. [ ] *Reset to AI values* only once there is an AI value (F4).
- **Output**: a clean install where profiles are set by hand, with a live wheel.

### F2 · Coaching agent (Best Agents bonus) — Tue 8 to Thu 10 Dec
- [x] `rovo:agent` "Bridge Coach": instructions (guides first and may show a short example of the adapted message, no judgements, explains where styles clash). Prompt in `resource/agent/prompts/bridge-coach.txt`.
- [x] Action `get-communication-advice` (receiver by name; the author comes from the platform). [ ] `find-related-work` (Graph, basic). [x] `log-consultation` (counters only, Rovo asks the user to confirm it; verified live).
- [x] `coaching` service with the 4×4 style matrix and the 5 suggestion types as a closed enumeration.
- [x] Edge cases: receiver or author in NO DATA, ambiguous receiver, receiver not found, empty receiver. (The draft is never sent to Bridge: the agent comments on it itself.)
- **Output**: "I am going to write to Marta…" in Rovo chat gets a useful answer based on the manual profiles.
- Start the **demo seed script** on Wed 9 Dec (Jira and Confluence comments for the 8 characters), because the analysis phase needs real data.

### F3 · Permissions and roles (+ Customers) — Thu 10 and Fri 11 Dec
- [~] Spike on permissions, from the docs: site admin = `mypermissions?permissions=ADMINISTER`; JSM agent = Jira lets the caller list the desk's customers (there is no documented agent call); customers need `X-ExperimentalApi: opt-in`; Rovo identity = `context.principal.accountId`. **[VERIFY live]** the first two, with an admin, an agent and a customer account.
- [x] `user` entity: effective access (site admin, JSM agent desks) behind `SiteAdminPort` and `ServiceDeskAccessPort`; each capability fails closed on its own. `getAccess` resolver tells the UI which tabs to show.
- [x] Guards `requireBridgeAdmin` and `requireJsmAgent`, with denial tests for the guards and for every People and Customers resolver. [x] Denial tests for Settings. [x] Denial tests for My progress.
- [x] `customer` entity: Customers tab (agents only) with the People design, limited to the desks where the caller is an agent; the directory adapter scopes as well as Jira does. Customer profiles are set by hand (same resolvers under other names). [ ] Customer comments for analysis come with F4.
- **Output**: no permission depends only on the UI.

### F4 · Automated analysis with the Teamwork Graph (Teamwork Graph bonus) — Fri 11 to Mon 14 Dec
- [ ] `analysis` entity: `TextSourcePort` with Jira, Confluence and JSM adapters; Graph adapters (conversations, Loom) behind the same interface.
- [ ] Incremental ingestion with cursor and idempotency (`processed_text` without storing text).
- [ ] `TraitAnalyzerPort`: `ForgeLlmAnalyzer` and `HeuristicAnalyzer`.
- [ ] State machine: NO DATA → LEARNING at 10 texts → STABLE at 40; a manual adjustment never changes the state; suggestions in STABLE with accept/dismiss.
- [ ] Trigger according to plan A or B from Spike 0.
- [x] `settings` entity: AI analysis toggle (site admin only, enforced in the backend), stored in Forge SQL, with a header badge for everyone. [ ] The source list is still static (all "Not connected"): replace `StaticSourceAvailabilityAdapter` with real probes per source and scope. [ ] The analysis must read `aiTuningEnabled` before changing any profile.
- [ ] Customers: JSM customer comments.
- **Reduced floor if time runs out**: analysis of Jira comments only, read through the Graph, with the heuristic analyzer, toggle and change history. Do not drop the Graph itself: the bonus depends on it.
- **Output**: profiles that change on their own with their reason in the history.

### F5 · My progress and polish — Mon 14 and Tue 15 Dec (NICE TO HAVE, first to cut)
- [x] `progress` entity and My progress screen following the mock-up, own data only (verified live: empty state, agent logging, KPIs and trend).
- [ ] Agent congratulation after 3 messages with no suggestions.
- [ ] Empty, loading and error states; accessibility (contrast, focus, target size); light and dark themes.

### F6 · Demo, delivery and presentation — Mon 14 to Wed 16 Dec
- [ ] Reproducible `seed/`: 8 characters with Jira and Confluence comments, and JSM customers with tickets.
- [ ] Test accounts with limited permissions for the judges, install link and a judges' README.
- [ ] Clean install on an empty site ("no data" scenario) and `forge deploy -e production`.
- [ ] Record the video (under 5 min): problem → People → red→green coaching → profile refined with a reason → JSM agent permissions → close. Upload it to YouTube as public.
- [ ] Devpost text: technical requirement, category and bonus prizes (Agents and Teamwork Graph).
- [ ] End-to-end rehearsal on the 15th and code freeze.
- [ ] **Submit on the 16th.**

### Reserve — 17 to 22 Dec
Only for incidents and fixes. No new features.

## 8. Risks

| Risk | Prob. | Impact | Mitigation |
|---|---|---|---|
| **The judges cannot install** because Graph scopes require an organization admin | High | High | Give the judges access to **our demo instance** with test accounts (already planned in the definition); explain it in the README; answer question 2 in F0 |
| The riskiest piece (automated analysis) is last | High | High | Spike 0 in F0; reduced floor defined; My progress is the first cut |
| `asApp` unavailable for the Graph in jobs | Medium | High | Plan B: user-triggered analysis and background REST with `asApp` |
| No way to list comments by author with curated queries | Medium | High | Walk work items and filter by author, or register a saved Cypher query; 25 per page means paginating |
| A scope not granted returns empty without an error | High | Medium | Explicit check of each source and a notice in Settings |
| Preview API: schema changes | Low | Medium | Client isolated in `analysis/infrastructure`; recorded responses in tests |
| Forge LLM unavailable or costly | Medium | Medium | `HeuristicAnalyzer` fallback |
| Only comments, no chats | High | Low | The design supports more sources, but the demo does not depend on them |
| Demo data not credible | Medium | High | Characters with clearly marked styles; check the analysis converges to their colour |
| Instance used by others before roles exist | Medium | Medium | Do not share the instance until F3; the minimal `require-user` guard stays from day one |
| 10 working days for 7 phases | High | High | F5 optional; architecture validated from day 1 with an end-to-end "who am I" |
| Perception of "profiling people" | Medium | Medium | No rankings or scores; only traits and counters are stored; AI toggle |

## 9. Acceptance criteria

- [ ] Clean install: profiles NO DATA, manual adjustment and the agent working.
- [ ] Demo instance: profiles refined with a reason in the history, and coaching with Graph data.
- [ ] No permission depends only on the UI (denial tests for People, Customers, Settings and My progress).
- [ ] `dependency-cruiser` in CI with no layer violations.
- [ ] Domain and services tested (≥80% coverage in those layers).
- [ ] Video under 5 min, public, covers the full flow and both bonus prizes.
- [ ] Install link and judge accounts tested from an external account.
- [ ] No Spanish text anywhere in the app or the repository.

## 10. Next step

Finish F0 (Spike 0 on the Teamwork Graph, the LLM spike, characters and video script), then F1.
