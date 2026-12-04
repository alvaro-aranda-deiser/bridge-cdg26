# Bridge (Forge app) · project rules

Bridge adapts each person's messages to the DISC profile of whoever receives them (Jira and JSM, Rovo agent, Teamwork Graph). Plan in `docs/PLAN.md`, architecture in `docs/ARCHITECTURE.md`, dated decisions in `docs/DECISIONS.md` (append a new entry whenever a decision is taken or changed).

## Environment
- Forge CLI 16 needs Node ≥ 22.23.4: `source $(brew --prefix nvm)/nvm.sh && nvm use 22.23.4`.
- App `bridge`, Developer Space **Alvaro**, runtime `nodejs24.x`. Installed (development) on `one-atlas-aklz.atlassian.net`.
- Commands: `npm run typecheck` · `npm run lint` (ESLint + layer rules) · `npm test` · `npm run build:frontend` · `forge lint` · `forge deploy -e development`.
- The frontend must be built (`static/frontend/dist`) before `forge deploy`.
- Gotchas: do **not** set `noEmit` in the root `tsconfig.json` (the Forge bundler's `ts-loader` needs emit; the `typecheck` script passes `--noEmit` itself). `npm run lint` is scoped to `src test shared`; `eslint.config.mjs` is protected by a hook, fix code instead of weakening it.

## Language
Everything is in **English**: code, comments, docs, commit messages and all UI text. Nothing in Spanish inside the app or the repo.

## Architecture (hexagonal, by entity, not negotiable)
- Entity first, layers below: `src/<entity>/{controllers,services,infrastructure}`.
- `controllers/` inbound (resolvers, Rovo actions, jobs, DTO). They only call services.
- `services/` the whole business layer: `domain/` pure, `ports/` interfaces, `*.service.ts` use cases. **No `@forge/*`.**
- `infrastructure/` outbound (Forge Storage/SQL, Jira, Teamwork Graph, LLM). It implements the ports.
- An entity may use another entity's services, never its controllers or infrastructure. `src/shared` is the shared kernel (errors, guards).
- `src/container.ts` is the only composition root.
- `dependency-cruiser` enforces this in `npm run lint`. Never relax the rules: fix the code.

## Fixed decisions
- Backend in strict TypeScript, no `any`. Frontend is Custom UI (React + Vite + TypeScript) with **Atlaskit** wherever a component exists. **Do not use UI Kit** for the interface.
- Types shared by backend and frontend live in `shared/contracts/<entity>/`.
- Authorization always in the backend (guards), never only in the UI.
- Never store the analysed text: only traits, reasons and counters.
- Bridge advises, it does not evaluate: no rankings or scores of people.
- Tests first for domain and services (Vitest). In-memory fake ports, no Forge mocks in services.
- Build order: manual profiles first; permissions next; automated analysis with the Teamwork Graph last (see `docs/PLAN.md`).
