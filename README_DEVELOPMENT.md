# StayFinder — Developer Guide

## Monorepo Layout
- `packages/shared` (`@stayfinder/shared`): Domain constants, TypeScript DTOs, and Zod 4 schemas compiled with `tsup` (`esm` + `cjs` + `.d.ts`).
- `apps/api` (`@stayfinder/api`): Express 5 MVC + Service + Repository backend, 12 Mongoose 9 models, idempotent 50-listing Pakistan seeder, and LangGraph.js AI + RAG subsystem.
- `apps/web` (`@stayfinder/web`): Next.js 16 App Router frontend, Tailwind CSS v4 tokens, TanStack Query v5, Zustand v5, React Hook Form v7, and lazy MapLibre GL JS + OpenFreeMap maps.

## Local Development Prerequisites
- Node.js 22.14+ / 24 LTS (`.nvmrc` pinned to `24`)
- `pnpm` 10.x (`npm install -g pnpm@10.30.3`)
- Dedicated MongoDB Atlas M0 Free cluster (`stayfinder` database) or local MongoDB replica set

## Quick Local Setup
```bash
cp .env.example .env
# Populate MONGODB_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
pnpm install
pnpm build:shared
pnpm seed           # Bootstraps admin, seeds exactly 50 Pakistan demo stays, ingests RAG corpus
pnpm dev            # Runs apps/api (port 4000) and apps/web (port 3000) in parallel
```

## Common Extension Points
- **Add a new API endpoint:** Define request/response schema in `packages/shared/src/schemas/index.ts` → add repository query in `apps/api/src/repositories/` → implement business rules & auth checks in `apps/api/src/services/` → add thin HTTP controller in `apps/api/src/controllers/` → wire middleware & route in `apps/api/src/routes/`.
- **Add a new Frontend page:** Create route in `apps/web/src/app/`, fetch via `apiFetch` in `services/api-client.ts`, register TanStack Query keys in `lib/query-keys.ts`, keep ephemeral UI state in `stores/ui.store.ts`, and include matching skeletons.
- **Add a new AI agent or tool:** Define bounded `StateGraph` (`recursionLimit <= 6`) in `apps/api/src/ai/workflows/`, derive `userId`/`role` exclusively from Express `req.auth`, call services (never raw Mongoose queries), and add deterministic mocked cases to `apps/api/src/ai/evals/deterministic.eval.test.ts`.
- **Add a new RAG knowledge document:** Append Markdown document to `APPROVED_KNOWLEDGE_CORPUS` in `apps/api/src/ai/rag/corpus.ts` with explicit `visibility` and `allowedRoles`, then run `pnpm rag:ingest`.
- **Switch LLM / Embedding provider:** Update `LLM_PROVIDER`, `LLM_MODEL`, `LLM_FALLBACK_PROVIDERS`, or `EMBEDDING_PROVIDER` in `.env` (strictly verified free-tier accounts only). Changing embedding model or dimensions requires re-running `pnpm rag:ingest` and recreating Atlas Vector Search indexes.

## Verification Commands
```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```
