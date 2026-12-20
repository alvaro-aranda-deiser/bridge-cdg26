# Bridge

<img src="assets/logo/bridge-logo-256.png" alt="Bridge logo" width="96" align="right">

**Speak their language.**

Bridge adapts every message to the person who will receive it. It gives each teammate and customer a communication profile based on the DISC model, fills it in from the work people already do in Atlassian, and puts it to use through a Rovo agent that coaches you before you write or speak.

Built for Atlassian Codegeist 2026, category **Apps for Business Teams**. A Forge app for Jira and Jira Service Management.

**Jump to:** [Why Bridge](#why-bridge) · [See the difference](#see-the-difference) · [How to test it](#how-to-test-it) · [Built on Atlassian](#built-on-the-atlassian-platform) · [Privacy](#privacy-and-responsible-ai) · [What's next](#whats-next) · [Run it yourself](#run-it-yourself)

## Why Bridge

The same message can land very differently. A direct "I need this by Friday" is clear to one person and abrupt to another. A warm, detailed update is welcome to one and noise to the next. Most miscommunication in teams is not about what was said but about how it was said, and nobody has the time to study how each colleague or customer likes to be addressed.

Bridge does that homework for you, and it does it where the work happens: in Jira, Jira Service Management, Confluence and Loom.

- **It knows how each person communicates.** Profiles are built from what people actually write, so there is no questionnaire to chase.
- **It tells you what to do about it.** Every profile ends in concrete **Do** and **Avoid** advice, and the Rovo agent turns it into help with your real message.
- **It advises, it never judges.** There are no rankings, no scores of people and no performance reviews. Bridge only helps a message land.

## See the difference

One update, written once, and how Bridge adapts it to the person who will receive it. The texts are an illustration of the kind of change the Bridge Coach suggests.

| Your draft | For a Dominance reader (direct, decisive) | For a Steadiness reader (calm, collaborative) |
|---|---|---|
| "Hi, I have been looking at the release plan and there are a few things I would like to talk through when you have a moment, about how the timeline could work with the new scope." | "The release moves to Friday because of the new scope. I need a yes or no on it by tomorrow at noon." | "Thanks for all the work on the release. The date moves to Friday because of the new scope. I know it is a change of plan, so let's go through it together tomorrow morning and decide how to split the work." |

Same facts, different delivery: short and decision-first for one person, warm and with time to react for the other. The profile tells you who is who, and the agent does the rewording.

## What it does

- **People.** Every teammate has a DISC profile (Dominance, Influence, Steadiness, Conscientiousness) made of 12 traits. Everybody shares the same 200 points among them (1 to 33 per trait), because Bridge describes how people behave, not how capable they are. Each profile shows its predominant style, a confidence level, what it is based on, and its **Do** and **Avoid** lists. A profile is either **automatic** (built from what the person writes, the default) or **manual** (set by hand with sliders; the analysis then leaves it alone).
- **Bridge Coach (Rovo agent).** Tell it who you want to communicate with and what you want to say. It explains how that person expects to be communicated with, where your style may clash with theirs and what to adjust, with a short example message when it helps. It works for written and spoken communication: a comment, a reply to a customer, an update, a meeting or a difficult call.
- **Customers.** Each Jira Service Management project has a Bridge page in its sidebar with the customers of that project only, with the same profile design. Only agents of the project see it.
- **My progress.** Each person sees their own coaching usage: counters and trend only, never the text.
- **Automatic analysis.** An AI step, running on Forge LLM, builds profiles from Jira comments, Jira Service Management comments, Confluence pages and Loom transcripts, read through the Teamwork Graph. See [How the automatic analysis works](#how-the-automatic-analysis-works).
- **Access.** Jira administrators choose which Jira groups are Bridge admins and which are Bridge users. It works out of the box, with no setup.
- **Settings.** Bridge admins switch the AI analysis on or off, choose which sources are read and run the analysis on demand.

## How to test it

This is the quickest path through everything Bridge does. It takes about 15 minutes, most of it waiting for the first analysis.

### 0. Install

Install Bridge on a Jira Cloud site you administer (see [Run it yourself](#run-it-yourself)). Installing in **Jira** is enough: you do not need to install it in Confluence. If Forge LLM asks for approval on the installation, approve it, because the automatic analysis needs it.

### 1. Permissions are ready from the first minute

On install Bridge creates its access policy by itself:

- The **Jira administrators** group and the **organization administrators** group (`org-admins`) become the **Bridge admins**.
- The group of **all Jira users** becomes the **Bridge users**.

No setup is needed. It is plug and play, and a Jira site admin can change the groups any time in **Jira settings > Apps > Bridge access**.

If you administer the site but do not see the **Settings** tab, you are probably in neither admin group (for example, you got admin rights through another group). Add one of your groups under **Bridge admins** in **Bridge access**.

| | Bridge admins | Bridge users |
|---|---|---|
| See every profile and get advice for anyone | ✅ | ✅ |
| Use the Bridge Coach agent | ✅ | ✅ |
| Edit their own profile | ✅ | ✅ |
| Edit **anyone's** profile | ✅ | ❌ |
| Open **Settings**: sources, AI analysis on/off, Run now | ✅ | ❌ |

People who belong to neither group cannot open Bridge. Every rule is enforced in the backend, not only in the UI.

### 2. Run the automatic analysis

Bridge fills profiles in from what people already write. It runs **once a day** by itself, but right after installing you should not wait a day:

1. Open **Bridge > Settings** as a Bridge admin (by default, a Jira administrator).
2. Make sure **AI analysis** is on and choose the sources to read. **Jira comments** are on by default. **Jira Service Management comments**, **Confluence pages** and **Loom transcripts** are optional and are read only if you switch them on.
3. Click **Run now**. The card shows the last run: when it finished, the texts read and the people analysed. A run can take several minutes. Profiles fill in as it progresses, so refresh People now and then.

Things to keep in mind:

- The analysis can only read what exists. The site needs **real content written by several people** (comments, pages, videos). On a brand-new or nearly empty site the run finishes without much to show.
- A comment on someone else's work item is read only while the author's view of it is recent (about 30 days).
- Profiles get more accurate as people write more. Each profile shows its confidence (Low, Medium, High) and what it is based on.
- Bridge never stores the analysed text, only traits, a short reason for each, and counters.

### 3. Define profiles by hand

The automatic analysis is optional. Anyone can set a profile with sliders instead:

- A **Bridge user** can set **only their own** profile.
- A **Bridge admin** can set the profile of **anyone**, which is the quickest way to fill a demo team.

A manual profile is never read by the analysis. Switching back to automatic reuses the texts already analysed.

### 4. Try the Rovo agent and read the Do and Avoid lists

This is where Bridge becomes actionable. A profile on its own is only information. Using it is what changes how a conversation goes, and there are two ways:

- **Talk to the agent.** Open Rovo, select **Bridge Communication Coach** and ask for help communicating with a specific person. You can ask for a message, to adapt one you have already written, or to prepare for a conversation. The agent reads that person's profile and shapes its advice to how they prefer to receive information.
- **Read the Do and Avoid lists.** Open any profile in **People** and read its **Do** and **Avoid** sections: short, concrete advice on what works and what to steer clear of with that person. No agent needed.

Try both with people whose profiles are already filled in, automatic or manual.

## Built on the Atlassian platform

| Piece | How Bridge uses it |
|---|---|
| **Forge** | The whole app: Custom UI, resolvers, scheduled and queued jobs, Forge SQL. Built to keep the **Runs on Atlassian** badge: the manifest declares no external services, so there is no egress. |
| **Rovo** | The Bridge Coach agent, with actions that read profiles and log coaching usage. |
| **Teamwork Graph** | Reads the texts that feed the analysis (Jira comments, Confluence pages, Loom transcripts) across products, as the person themself. |
| **Forge LLM** | Rates how strongly each of the 12 traits shows in a batch of texts, inside Atlassian's infrastructure. |
| **Jira Service Management** | A Bridge page in each service project, with the customers of that project. |
| **Jira Product Discovery** | Where the team prioritised the idea and chose Bridge by vote. |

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
6. **Confidence.** Low under 3 texts, Medium from 3, High from 10, where the AI stops changing the profile. Manual profiles show "Manual" instead of a confidence. These thresholds are provisional.

The job is resumable: it stops by itself before the 15-minute function limit, saves where it was and queues the next step.

## Privacy and responsible AI

A personality model is only acceptable at work if it is safe to use. Bridge is designed with that in mind, and with the EU AI Act in mind. That is a design intent, not a compliance claim.

- **The analysed text is never stored.** Only traits, short reasons, counters and ids are kept.
- **Only words are read.** What people write and the transcripts of the Loom videos they recorded. Audio, video, tone, voice, gestures and facial expressions are never analysed, so Bridge does no emotion recognition.
- **It advises and never evaluates.** No scores, rankings or comparisons of people, and it is not meant for hiring or performance decisions.
- **People stay in control.** Anyone can set their own profile by hand, and a manual profile is never analysed.
- **Authorization in the backend.** People is for Bridge users and admins (users change only their own profile); Settings is for Bridge admins and Access for Jira administrators; Customers is for the Jira Service Management agents of each project who are also Bridge users.
- **No external services.** The analysis runs on Forge LLM and the data lives in Forge SQL. Forge LLM usage is billed to the app developer.

## What's next

- **More data sources.** Slack, Microsoft Teams and other sources available through the Teamwork Graph, for more complete profiles.
- **Profile permissions.** More permission levels, so not everyone sees the full detail of every profile.
- **Teams.** Not only filtering people by team, but insight on how to communicate with a whole team.
- **Conversational profiling.** An AI conversation with a few situations, from which Bridge builds the profile. A more realistic alternative to a test for people who prefer to answer on the spot.
- **Discard AI-written text.** Identify text that was written or polished by an AI, as far as possible, so it does not count towards a person's analysis.
- **Easier manual mode.** No more working out where to place leftover or missing points to complete a profile.

## Architecture

Hexagonal, organised by entity first and layers below: `src/<entity>/{controllers,services,infrastructure}`.

- `controllers/` are inbound adapters (resolvers, Rovo actions, jobs). They only call services.
- `services/` is the business layer: pure domain, ports and use cases. It never imports `@forge/*`.
- `infrastructure/` are outbound adapters (Forge SQL, Jira, Teamwork Graph, LLM) that implement the ports.
- `src/container.ts` is the only composition root. `dependency-cruiser` enforces the layer rules in `npm run lint`.

How it is kept in shape: strict TypeScript with no `any`, more than 370 unit tests that run the business layer against in-memory fakes of its ports (no Forge mocks), and more than 50 dated decisions in the decision log, each with what it costs.

Entities: `user`, `access`, `profile`, `customer`, `coaching`, `progress`, `settings`, `analysis`. Types shared with the Custom UI live in `shared/contracts/`. The frontend is Custom UI (React, Vite, TypeScript) built with Atlaskit.

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Every decision is dated in [docs/DECISIONS.md](docs/DECISIONS.md), and the technical spikes are in [docs/spikes/](docs/spikes/).

## Run it yourself

### Requirements

- Node.js ≥ 22.23.4 (required by Forge CLI 16)
- Forge CLI, logged in (`forge whoami`)
- A Jira Cloud site you administer, with access to Rovo and the Teamwork Graph.

### Setup

```bash
npm install
npm --prefix static/frontend install
```

### Commands

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript check of the backend |
| `npm run lint` | ESLint and the hexagonal layer rules |
| `npm test` | Unit tests (Vitest) |
| `npm run build:frontend` | Type-checks and builds the Custom UI into `static/frontend/dist` |
| `forge lint` | Forge manifest and app checks |

### Deploy and install

Build the frontend first, then deploy and, the first time, install:

```bash
npm run build:frontend
forge deploy -e development
forge install -e development -s <site>.atlassian.net -p Jira
```

Good to know:

- **New scopes or modules are a major version.** Deploy with `forge deploy -e development --approve MAJOR_VERSION_RULE`, then run `forge install --upgrade`.
- **Install in Jira only.** The CLI suggests installing in Confluence too because of the Confluence scopes, but it is not needed, and a second installation would register a second copy of the Rovo agent.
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
assets/logo/            Bridge logo
docs/                   Plan, architecture, decisions, spikes
```

## Documentation

- [docs/PLAN.md](docs/PLAN.md): goal, build order, phases and risks
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): layers, entities, data and permissions
- [docs/DECISIONS.md](docs/DECISIONS.md): dated decisions
- [docs/spikes/](docs/spikes/): what the Teamwork Graph and Forge LLM spikes found
- [CLAUDE.md](CLAUDE.md): project rules for contributors and AI assistants

## License

Copyright © 2026 the Bridge authors ([AUTHORS](AUTHORS)). All rights reserved. The code may be viewed, installed and run to evaluate it, including in Codegeist 2026; any other use needs the authors' written permission. See [LICENSE](LICENSE).

## Known limits

- The Teamwork Graph and Forge impersonation are in preview or marked as not yet supported, so behaviour may change.
- A comment on someone else's work item is only seen while the author's view of it is recent (about 30 days).
- Customers are read through the admin's permissions, so customer comments on items the admin cannot see are missed.
- Confidence thresholds and text weights are provisional and need tuning with real data.
- The Teamwork Graph sometimes refuses reads that use a role (for example "viewed" work items), for some people or for a whole run, and it changes from one run to the next. When that happens the run still finishes and reads what it can, so a run can add few or no texts; running it again later usually reads more. Each refused read is written to the app logs.
- People lists at most 500 people and Customers at most 200 customers per project. When there are more, a notice says so, and the search and the filters only cover the ones listed.
