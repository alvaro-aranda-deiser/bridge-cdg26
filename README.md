# Bridge

*Speak their language.* Bridge is a Forge app for Jira and Jira Service Management with a Rovo agent that helps each person adapt their messages to the DISC profile of the person who will read them. It advises; it never writes for you and never evaluates anyone.

Built for Atlassian Codegeist 2026 (Apps for Business Teams).

- Plan: [docs/PLAN.md](docs/PLAN.md)
- Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Project rules: [CLAUDE.md](CLAUDE.md)

## Requirements

- Node.js ≥ 22.23.4 (required by Forge CLI 16)
- Forge CLI, logged in (`forge whoami`)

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

Build the frontend first, then deploy and (the first time) install:

```bash
npm run build:frontend
forge deploy -e development
forge install -e development -s <site>.atlassian.net -p Jira
```

## Code layout

Entity first, layers below: `src/<entity>/{controllers,services,infrastructure}`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
