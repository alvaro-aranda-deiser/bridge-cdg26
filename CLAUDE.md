# Bridge (Forge app) · reglas del proyecto

Bridge adapta los mensajes de cada persona al perfil DISC de quien los recibe (Jira y JSM, agente Rovo, Teamwork Graph). Plan en `docs/PLAN.md`, arquitectura en `docs/ARCHITECTURE.md`.

## Entorno
- Forge CLI 16 exige Node ≥ 22.23.4: `source $(brew --prefix nvm)/nvm.sh && nvm use 22.23.4`.
- App `bridge`, Developer Space **Alvaro**. Runtime `nodejs24.x`.
- Comandos: `npm run typecheck` · `npm run lint` (ESLint + reglas de capas) · `npm test` · `npm run build:frontend` · `forge lint` · `forge deploy -e development`.
- El frontend debe estar compilado (`static/frontend/dist`) antes de `forge deploy`.

## Arquitectura (hexagonal, no negociable)
- `src/controllers/` entrada (resolvers, actions de Rovo, jobs, guards, DTO). Solo llaman a servicios.
- `src/services/` toda la capa de negocio: `domain/` puro, `ports/` interfaces, `*.service.ts`. **Sin `@forge/*`.**
- `src/infrastructure/` salida: Forge Storage/SQL, Jira, Teamwork Graph, LLM. Implementa los puertos.
- `src/container.ts` es la única raíz de composición.
- `dependency-cruiser` hace cumplir las capas en `npm run lint`. No relajar las reglas: arreglar el código.

## Decisiones fijadas
- Backend en TypeScript estricto, sin `any`. Frontend Custom UI (React + Vite + TypeScript) con **Atlaskit** siempre que exista componente. **No usar UI Kit** para la interfaz.
- Los tipos que cruzan backend y frontend viven en `shared/contracts/`.
- Autorización siempre en el backend (guards), nunca solo en la interfaz.
- No guardar el texto analizado: solo rasgos, motivos y contadores.
- Bridge aconseja, no evalúa: sin rankings ni notas de personas.
- Tests primero en dominio y servicios (Vitest). Puertos falsos en memoria, sin mocks de Forge en servicios.
