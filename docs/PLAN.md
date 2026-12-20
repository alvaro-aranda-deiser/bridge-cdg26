# Bridge · Plan and status (Codegeist 2026)

> Updated 2026-12-20. This file started as the implementation plan and now records what was built and what is left.
> Sources: Bridge definition (an internal Confluence page, written in Spanish) · [Devpost](https://codegeist2026.devpost.com/) · [Teamwork Graph docs](https://developer.atlassian.com/platform/teamwork-graph/).
> Architecture: [ARCHITECTURE.md](ARCHITECTURE.md). Decisions: [DECISIONS.md](DECISIONS.md). Everything in the repo and in the app is in English.

## 1. Goal

Win **Codegeist 2026 · Apps for Business Teams** with **Bridge**: a Forge app for Jira and Jira Service Management with a Rovo agent that adapts each person's messages to the DISC profile of the person who will receive them. Profiles are first set by hand and then refined from what people write, read through the Teamwork Graph. Bridge advises; it never evaluates anyone.

Bonus prizes we aim for: **Best Agents** and **Best apps with Teamwork Graph integration**.

### What the judges score (20% each)

| Criterion | What it means for Bridge |
|---|---|
| Technical implementation: does it really work, not one hardcoded path? | Real Graph data, backend permissions, real NO DATA / LEARNING / STABLE states, a resumable job |
| Design: a complete, coherent product? | Atlaskit throughout, careful empty, loading and error states, one design for People and Customers |
| Impact: real problem, real audience? | Support, sales and manager narrative; "Bridge never evaluates anyone" |
| Innovation | Coaching by the **combination** of styles (writer × receiver), and profiles built from work people already do |
| Presentation | The README and the "How to test it" steps |

## 2. Build order

**Manual first, automation last** (D05):

1. **Manual profiles.** Profiles are set by hand (in an explicit manual mode, D26); the coaching agent and the rest of the product work on them.
2. **Permissions**, before any automated analysis (D08, D32–D36).
3. **Automatic analysis with the Teamwork Graph** last, because it depends on things that had to be verified first (Graph access, scopes, background identity, LLM).

## 3. Status by phase

| Phase | Scope | Status |
|---|---|---|
| F0 · Foundations and spikes | Forge app, entity-first hexagonal repo, strict TypeScript, Vitest, ESLint and `dependency-cruiser` layer rules; Spike on the Teamwork Graph (`docs/spikes/twg.md`) and on Forge LLM (`docs/spikes/llm.md`) | Done |
| F1 · Manual profiles and People | Domain (traits, scores, predominant colour, states), Forge SQL, `ProfileService`, People table with search and colour filter, profile with wheel and sliders, forced-choice assessment (D43) | Done |
| F2 · Coaching agent | `rovo:agent` Bridge Communication Coach, actions `get-communication-advice` and `log-consultation`, the 4×4 style matrix, five suggestion types, the Do and Avoid lists | Done |
| F3 · Permissions and Customers | Access policy by Jira group with plug and play defaults, admin page, guards with denial tests, Customers page in each JSM project | Done |
| F4 · Automatic analysis | Text sources (Jira comments, JSM comments, Confluence pages, Loom transcripts) with weights, Forge LLM analyzer, resumable async job, daily trigger and "Run now", Settings | Done |
| F5 · My progress and polish | Own consultation counters, monthly trend, by receiver style, highlighted improvements; empty, loading and error states | Done |
| F6 · Delivery | README with "How to test it", decision log, listings capped at 500 and 200 | In progress, see section 4 |

## 4. What is left

- **Production.** The app is deployed and tested in the `development` environment only. It still has to be deployed to `production`, installed there on a clean site, and given a distribution link for the judges. Each environment has its own database, so production starts empty.
- **Clean install on a second site**, with an administrator and with a normal user: the default permissions, the migrations, the Forge LLM approval and "Run now" on an almost empty site.
- **To verify**: the agent icon in Rovo, the agent preparing a conversation or a meeting, that Loom is read only as a transcript, and the Runs on Atlassian status in the Developer Console (the CLI says the app is eligible).
- **Legal**: a licence for the repository and, if the app is listed, a privacy policy and a support contact.
- **Known limits** are in the README. The main one is the Teamwork Graph preview: role-based reads sometimes fail from Forge for some people or for a whole run (D52).

### Ideas after the contest

More data sources (Slack, Microsoft Teams) through the Teamwork Graph; more permission levels for profile detail; a Team concept with advice for communicating with a whole team; conversational profiling; discarding text written by an AI; an easier manual mode.

## 5. Decisions taken

The full, dated log (with reasons and costs) is in [DECISIONS.md](DECISIONS.md). A summary:

| Topic | Decision |
|---|---|
| Architecture | Hexagonal, **entity first**, layers below: `src/<entity>/{controllers,services,infrastructure}` (D01) |
| Backend | Strict TypeScript, no `any` (D02) |
| Frontend | Custom UI with React + Vite + TypeScript, **Atlaskit wherever a component exists**, no UI Kit (D02) |
| Storage | Forge SQL (D04) |
| Language | English for docs, code and every UI text (D03) |
| Privacy | The analysed text is never stored; only traits, reasons and counters (D06) |
| Product | Bridge advises and does not evaluate; no rankings or scores of people (D07) |
| Authorization | Always in the backend (D08); access by Jira group (D32) |
| Profiles | Everybody shares the same 200 points (D27); each profile is automatic or manual, never a blend (D26) |
| Analysis | Forge LLM with Haiku (D17), one resumable async job (D18), read each person as themselves with the admin as fallback (D20), three connectable sources plus Loom (D21, D42) |

## 6. What the Teamwork Graph documentation says

Details in [ARCHITECTURE.md](ARCHITECTURE.md) §5.2. What shaped the plan:

1. **Preview.** The schema may change with one month's notice.
2. **Only curated or saved Cypher queries** for new apps. Curated queries return **at most 25 per page**, and there is no "comments written by a user" query (there is `jiraWorkItemComments` per work item).
3. **Every object type needs its scope, and a missing one returns empty without an error.**
4. **Installing with Teamwork Graph scopes requires an organization administrator.**
5. **A scheduled job has no user** and the Graph cannot run as the app (D11), so Bridge reads as each person with `allowImpersonation` (D20).
6. **Runs on Atlassian** (no egress) is recommended, which favours Forge LLM over an external model.

## 7. Risks

| Risk | Prob. | Impact | Mitigation |
|---|---|---|---|
| **The judges cannot install** because Graph scopes require an organization admin | High | High | Explain it in the README; give the judges access to a prepared site; test a clean install |
| The Teamwork Graph preview changes or refuses reads (D52) | Medium | High | Reads are spaced and retried; a run keeps what it could read; manual profiles work without it |
| Forge LLM usage is billed to the app developer, and each "Run now" spends credit | Medium | Medium | A time budget per run, texts never analysed twice, an admin switch for the analysis |
| A large site makes the lists slow | Medium | Medium | Lists are capped and say so (D51) |
| A personality model can feel intrusive | Medium | High | Only text is read, the text is never stored, nothing ranks or scores people, and anyone can set their own profile by hand |
