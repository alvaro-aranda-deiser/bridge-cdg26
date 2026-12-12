# Bridge

*Speak their language.* Bridge is a Forge app for Jira and Jira Service Management with a Rovo agent that helps each person word their messages for the DISC profile of whoever will read them. It advises; it never writes for you and never evaluates anyone.

Built for Atlassian Codegeist 2026 (category: Apps for Business Teams).

> **Status: work in progress.** Profiles, the coaching agent, permissions, My progress and the automatic analysis work end to end on a development site. The demo data, the video and the production release are still to do. See [docs/PLAN.md](docs/PLAN.md).

## What it does

- **People.** Every teammate has a DISC profile (Dominance, Influence, Steadiness, Conscientiousness) made of 12 traits. Everybody shares the same 200 points among them (1 to 33 per trait), because Bridge describes how people behave, not how capable they are. Anyone can read it; each profile is either **automatic** (built from what the person writes, the default) or **manual** (set by hand with sliders; the analysis then leaves it alone). Switching to manual is explicit, and switching back reuses the texts already analysed.
- **Bridge Coach (Rovo agent).** Tell it who you want to communicate with and what you want to say. It explains how that person expects to be communicated with, where your style may clash with theirs, and what to adjust. It teaches you what to adjust and why, with a short example text when it helps, and it makes no judgements about people.
- **Customers.** Each Jira Service Management project has a Bridge page in its sidebar with the customers of that project only, with the same profile design. Only agents of the project see it.
- **My progress.** Each person sees their own coaching usage: counters and trend only, never the text.
- **Automatic analysis.** An optional AI step refines profiles from what people write, read through the Teamwork Graph. See below.
- **Access** (Jira settings > Apps > Bridge access, for Jira administrators only). They choose which Jira groups are admins (edit any profile, Settings) and which are users (see everyone, edit only their own profile). Out of the box the Jira administrators group runs Bridge and the group of all Jira users may use it (change it on that page); people in no listed group cannot open Bridge.
- **Settings.** Bridge admins switch AI analysis on or off, choose which sources are read, and can run the analysis on demand.

Bridge advises how to communicate with people. It does not rank, score or compare people.

## DISC in one minute

DISC is a simple, widely used model of **communication style**. It describes how someone tends to work and to expect to be communicated with, along two axes: how outgoing and fast-paced they are, and whether they focus more on tasks or on people. That gives four styles:

```mermaid
quadrantChart
    title The four DISC styles
    x-axis Reserved and steady --> Outgoing and fast-paced
    y-axis People-focused --> Task-focused
    quadrant-1 Dominance
    quadrant-2 Conscientiousness
    quadrant-3 Steadiness
    quadrant-4 Influence
    "D": [0.80, 0.80] radius: 16, color: #C9372C
    "C": [0.20, 0.80] radius: 16, color: #1D7AFC
    "S": [0.20, 0.20] radius: 16, color: #22A06B
    "I": [0.80, 0.20] radius: 16, color: #E2B203
```

| | Style | Sounds like | What helps when communicating with them |
|---|---|---|---|
| 🟥 **D** | Dominance | Direct, decisive, results-driven | Lead with the decision you need, keep it short, say by when |
| 🟨 **I** | Influence | Enthusiastic, sociable, persuasive | Open warmly, share the big picture first, acknowledge their ideas |
| 🟩 **S** | Steadiness | Patient, collaborative, consistent | Give context for changes, allow time to answer, keep a calm tone |
| 🟦 **C** | Conscientiousness | Analytical, precise, systematic | Be precise, add data and steps, give time to check the details |

Nobody is a single colour. Bridge scores 12 traits (three per colour, 200 points shared among them, so nobody can be high in everything), shows all four colours for each person, and calls the highest one their *predominant* style, together with any other colour over the average within 10 points of it. The remaining colours over the average are marked *above average* in the profile, and a profile at the average everywhere has no predominant style.

DISC is a model of how people prefer to communicate, not a scientific measure of personality, and it is not meant for hiring or evaluating anyone. Bridge uses it for one purpose: to help a message land.

## How the automatic analysis works

1. **Sources.** An admin connects them in Settings. Jira comments are on by default; Jira Service Management comments, Confluence pages and Loom video transcripts are optional. A source that is not connected is never read.
2. **Reading.** A daily job (and the "Run now" button) walks each person's work items, Confluence pages and Loom videos through the Teamwork Graph. It reads as the person themself and, when the Graph does not allow that (customers, accounts outside the organization), as the admin who switched AI analysis on.
3. **Weights.** A comment counts as one text. A Confluence page counts half when its creator is its only editor, and a quarter when others edited it too. A Loom video counts as one text: only its transcript is read, and a video with several named speakers is skipped.
4. **Analysis.** Forge LLM (Claude Haiku) rates how strongly each of the 12 traits shows in batches of texts, and Bridge turns that into points that add up to 200. The text lives in memory only while it is analysed; Bridge stores traits, reasons, counters and the ids of what was read.
5. **Blending.** The result is blended into the profile, weighted by how many texts stand behind it. Only automatic profiles are analysed: a manual profile is never read, and what was analysed before it went manual is kept aside and used again if it goes back to automatic. A text is never analysed twice.
6. **Confidence.** Low under 3 texts, Medium from 3, High from 10, where the AI stops changing the profile. Manual profiles show "Manual" instead of a confidence. These thresholds are lowered for demos.

The job is resumable: it stops by itself before the 15-minute function limit, saves where it was and queues the next step.

## Privacy

- The analysed text is never stored.
- Only text is read: what people write and the transcript of the Loom videos they recorded. Audio, video, tone and gestures are never analysed.
- Authorization is enforced in the backend (guards), not only in the UI. People is for Bridge users and admins (users change only their own profile); Settings is for Bridge admins and Access for Jira administrators; Customers is for JSM agents of each desk who are also Bridge users.
- Forge LLM usage is billed to the app developer.

## Architecture

Hexagonal, organised by entity first and layers below: `src/<entity>/{controllers,services,infrastructure}`.

- `controllers/` are inbound adapters (resolvers, Rovo actions, jobs). They only call services.
- `services/` is the business layer: pure domain, ports and use cases. It never imports `@forge/*`.
- `infrastructure/` are outbound adapters (Forge SQL, Jira, Teamwork Graph, LLM) that implement the ports.
- `src/container.ts` is the only composition root. `dependency-cruiser` enforces the layer rules in `npm run lint`.

Entities: `user`, `profile`, `customer`, `coaching`, `progress`, `settings`, `analysis`. Types shared with the Custom UI live in `shared/contracts/`. The frontend is Custom UI (React, Vite, TypeScript) built with Atlaskit.

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Every decision is dated in [docs/DECISIONS.md](docs/DECISIONS.md), and the technical spikes are in [docs/spikes/](docs/spikes/).

## Requirements

- Node.js ≥ 22.23.4 (required by Forge CLI 16)
- Forge CLI, logged in (`forge whoami`)
- A Jira Cloud site you administer. For the Rovo agent and the Teamwork Graph, the site needs access to both.
- A Confluence site on the same cloud site, if you want to read Confluence pages.

## Setup

```bash
npm install
npm --prefix static/frontend install
```

## Commands

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript check of the backend |
| `npm run lint` | ESLint and the hexagonal layer rules |
| `npm test` | Unit tests (Vitest) |
| `npm run build:frontend` | Type-checks and builds the Custom UI into `static/frontend/dist` |
| `forge lint` | Forge manifest and app checks |

## Deploy

Build the frontend first, then deploy and, the first time, install:

```bash
npm run build:frontend
forge deploy -e development
forge install -e development -s <site>.atlassian.net -p Jira
```

Good to know:

- **New scopes or modules are a major version.** Deploy with `forge deploy -e development --approve MAJOR_VERSION_RULE`, then run `forge install --upgrade`.
- **Confluence pages need the app installed in Confluence too:** `forge install -p Confluence -s <site>.atlassian.net -e development`. It is a separate installation with its own database.
- **Database migrations** run on install and upgrade. A minor deploy does not trigger them; an hourly safety-net trigger applies any new ones.
- **Forge LLM** (the `llm` module) needs an admin to approve it on each installation.
- The Teamwork Graph is in preview. The app uses `allowImpersonation` on the Graph scopes so a scheduled job can read as a person.

## Code layout

```
manifest.yml            Forge modules, scopes, triggers, queue
src/                    Backend (TypeScript, one folder per entity)
shared/contracts/       Types shared by backend and frontend
static/frontend/        Custom UI (React, Vite, Atlaskit)
resource/agent/         Prompt of the Bridge Coach agent
test/                   Vitest tests, with in-memory fakes for the ports
seed/                   Demo data (to do)
docs/                   Plan, architecture, decisions, spikes
```

## Documentation

- [docs/PLAN.md](docs/PLAN.md): goal, build order, phases and risks
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): layers, entities, data and permissions
- [docs/DECISIONS.md](docs/DECISIONS.md): dated decisions
- [docs/spikes/](docs/spikes/): what the Teamwork Graph and Forge LLM spikes found
- [CLAUDE.md](CLAUDE.md): project rules for contributors and AI assistants

## Known limits

- The Teamwork Graph and Forge impersonation are in preview or marked as not yet supported, so behaviour may change.
- A comment on someone else's work item is only seen while the author's view of it is recent (about 30 days).
- Customers are read through the admin's permissions, so customer comments on items the admin cannot see are missed.
- Confidence thresholds and text weights are provisional and need tuning with real data.
