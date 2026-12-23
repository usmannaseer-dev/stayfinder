# StayFinder

A portfolio-focused property and stay marketplace built with Next.js, React, Node.js, Express and MongoDB, with generative AI, LLM-powered workflows, AI agents and Retrieval-Augmented Generation (RAG).

> **Status:** MVP Implemented & Locally Verified (35/35 automated tests, ESLint, TypeScript, and production builds passing; pending user-authorized GitHub push, MongoDB Atlas provisioning, and Vercel deployment).
>
> **Budget:** $0 application runtime and infrastructure. The developer's paid Antigravity subscription is separate from application runtime costs.
>
> **Isolation:** StayFinder is completely independent of `gemini-ai-platform` with its own GitHub repository, dedicated Vercel projects (`stayfinder-web`, `stayfinder-api`), dedicated MongoDB Atlas project/cluster/database, and separate environment secrets.
>
> **Reference:** [Airbnb](https://www.airbnb.com/) (confirmed by the user). Use it to study product patterns and guest/host journeys, not to clone its brand or protected assets. The first release focuses on stay/property discovery and booking; adjacent Airbnb categories such as Experiences and Services are not automatically in scope.

## Project goals

- Build an original StayFinder experience informed by Airbnb's discovery, search, listing and booking patterns.
- Build a real full-stack application, not a static frontend.
- Demonstrate secure MERN development, MVC, authentication, dashboards and database design.
- Demonstrate AI agents, tool calling, LLM provider abstraction, semantic search and RAG.
- Keep hosting, database, maps and AI usage within verified free quotas.
- Maintain complete setup, architecture, API, security, AI and deployment documentation.

## Planned features

### Marketplace
- Public homepage and listing discovery.
- Search, filters, sorting, pagination and map.
- Listing details and owner information.
- 50 clearly identified demo listings.
- Booking requests (no payment processing).
- Reviews and favorites, subject to reference requirements.

### Accounts and dashboards
- Registration, login, logout and secure refresh flow.
- User profile and dashboard.
- User-owned listing management where applicable.
- Admin dashboard and listing moderation.
- Role-based access and audit events.

### AI
- Search Concierge: natural-language search over real listing data.
- Help Assistant: RAG answers with source citations.
- Listing Writer: drafts based only on host-provided facts.
- Moderation Assistant: flags suspicious listings for human review.
- AI Lab: demonstrates actual agent workflows and retrieval.
- Provider abstraction with free-quota limits and no paid fallback.

## Technology stack

| Layer | Planned technology |
|---|---|
| Frontend | Next.js App Router, React, TypeScript |
| UI | Tailwind CSS, selective shadcn/ui |
| Backend | Node.js, Express, TypeScript |
| Architecture | Express MVC + services + repositories |
| Database | MongoDB Atlas Free, Mongoose |
| API state | TanStack Query |
| UI state | Zustand |
| Forms | React Hook Form + Zod |
| Maps | MapLibre GL JS + OpenFreeMap |
| Geocoding | Server-side Nominatim with caching and policy compliance |
| Agents | LangGraph.js |
| LLM | Configurable Gemini / Groq / OpenRouter adapters, free quotas only |
| Vector search | MongoDB Atlas Vector Search initially |
| Tests | Vitest, Supertest, Playwright |
| Hosting | GitHub and Vercel Hobby, subject to current terms and limits |

## Architecture

```text
Browser
  -> Next.js frontend
  -> same-origin /api/* rewrite
  -> Express API (routes, middleware, controllers)
  -> services
  -> repositories / Mongoose
  -> MongoDB Atlas

Express AI service
  -> LangGraph agent workflow
  -> authorized tools
  -> listing services / RAG retrieval
  -> LLM provider adapter
  -> configured free API quota
```

MongoDB Atlas is used for both application data and the initial vector search implementation to avoid adding a separate vector database. The initial design uses two vector indexes: listings and knowledge chunks.

## Repository layout

```text
stayfinder/
  AGENTS.md
  README.md
  README_DEVELOPMENT.md
  CHANGELOG.md
  apps/
    web/       # Next.js
    api/       # Express MVC + AI subsystem
  packages/
    shared/    # Shared types, schemas and constants
  docs/
  reference/
```

See `AGENTS.md` and `docs/ARCHITECTURE.md` for the full planned structure.

## Free-tier policy

- No paid services, paid APIs, paid models or paid upgrades.
- Do not add a credit card to a provider for this project.
- Do not enable automatic billing or usage overages.
- Verify current official quotas, inactivity rules, acceptable-use terms and card requirements before enabling a service.
- Antigravity's paid development plan does not grant free runtime API access to the deployed application.
- If a free quota is exhausted, show a clear message or fall back to deterministic non-AI functionality. Never silently use a paid provider.

Planned providers include Vercel Hobby, MongoDB Atlas Free, OpenFreeMap, and free API quotas from supported LLM providers. Cloudinary is optional and must be verified before use.

## Setup

> Setup instructions will be finalized in Phase 2 after package versions and deployment choices are verified.

Expected prerequisites:
- Node.js version compatible with the selected Next.js release.
- pnpm.
- Git.
- MongoDB Atlas Free account.
- Optional free-tier LLM provider account for AI features.

Expected initial commands (confirm actual scripts after Phase 2):

```bash
pnpm install
pnpm dev
pnpm lint
pnpm test
pnpm build
```

## Environment variables

The actual `.env.example` is maintained by the project. Expected variables may include:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection |
| `CLIENT_URL` | Frontend origin |
| `API_URL` | Express deployment URL |
| `JWT_ACCESS_SECRET` | Access token signing secret |
| `JWT_REFRESH_SECRET` | Refresh token signing secret |
| `ADMIN_EMAIL` | Initial admin email |
| `ADMIN_PASSWORD` | Initial admin password |
| `LLM_PROVIDER` | Selected LLM adapter |
| `LLM_MODEL` | Selected generation model |
| `LLM_FALLBACK_PROVIDERS` | Explicitly enabled free fallbacks |
| `GEMINI_API_KEY` | Gemini key, if enabled |
| `GROQ_API_KEY` | Groq key, if enabled |
| `OPENROUTER_API_KEY` | OpenRouter key, if enabled |
| `EMBEDDING_PROVIDER` | Embedding adapter |
| `EMBEDDING_MODEL` | Embedding model |
| `EMBEDDING_DIMENSIONS` | Vector dimensions |
| `MAP_STYLE_URL` | Map style URL |
| `STORAGE_PROVIDER` | Local or optional remote storage |
| `CLOUDINARY_CLOUD_NAME` | Optional Cloudinary configuration |
| `CLOUDINARY_API_KEY` | Optional Cloudinary configuration |
| `CLOUDINARY_API_SECRET` | Optional Cloudinary configuration |

Never commit `.env`. Never expose private values with `NEXT_PUBLIC_` variables.

## Documentation

- `AGENTS.md` — build-agent rules, architecture, phases and acceptance criteria.
- `README_DEVELOPMENT.md` — developer setup and extension guide (to be completed during implementation).
- `docs/ANALYSIS.md` — reference website analysis.
- `docs/ARCHITECTURE.md` — system architecture.
- `docs/DATABASE.md` — collections, schemas and indexes.
- `docs/API_DOCUMENTATION.md` — REST API contracts.
- `docs/SECURITY.md` — threat model and security controls.
- `docs/AI_AGENTS.md` — agent roles, graphs and tools.
- `docs/LLM_PROVIDERS.md` — provider configuration and quotas.
- `docs/RAG_PIPELINE.md` — ingestion, embeddings and retrieval.
- `docs/FREE_TIER_LIMITS.md` — verified free-tier constraints.
- `docs/DEPLOYMENT.md` — GitHub and Vercel deployment.
- `docs/TESTING.md` — test strategy and actual results.
- `CHANGELOG.md` — milestone changes.

## Portfolio evidence

Fill these only with real evidence:
- Live demo URL.
- GitHub repository.
- Screenshots and short demo video.
- Architecture diagram.
- One difficult engineering problem and its solution.
- Actual Lighthouse results and test conditions.
- Actual AI evaluation sample size and pass rate.
- Actual measured AI latency and quota limitations.

## How to change things

Detailed instructions will be added to `README_DEVELOPMENT.md` as each subsystem is implemented. Planned topics include:
- Updating design tokens and page layouts.
- Adding a page or reusable component.
- Adding an Express route, controller, service or model.
- Adding a database index or migration/seed change.
- Adding an AI agent, graph node or typed tool.
- Changing LLM or embedding providers.
- Adding and re-indexing RAG knowledge sources.
- Updating map tile/geocoding configuration.
- Running tests and deploying safely.

## Changelog

### Planning
- Combined the reference implementation brief with the full-stack and AI-agent requirements.
- Added a phased Antigravity workflow with approval gates.
- Selected MongoDB Atlas Vector Search for the initial zero-extra-service RAG design.
- Selected MapLibre + OpenFreeMap rather than mixing Leaflet and MapLibre.
- Made Cloudinary optional behind a storage adapter.
- Added AI Lab, agent evaluations, RAG isolation and booking concurrency requirements.
