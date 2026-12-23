# Changelog

## 0.1.0 — Initial Release (2026-12-23)

### Added
- **Architecture & Product Documentation:** `ANALYSIS.md`, `REFERENCE_AUDIT.md`, `PRODUCT_REQUIREMENTS.md`, `DESIGN_SYSTEM.md`, and `DECISIONS.md`.
- **Phase 2 Monorepo Foundation:** Git initialization, `.gitignore`, `.nvmrc`, `.env.example`, `pnpm` workspace (`apps/web`, `apps/api`, `packages/shared`), TypeScript strict configs, ESLint flat configs, Zod 4 env validation, cached serverless MongoDB connector, `/api/v1/health/live` & `/health/ready`.
- **Phase 3 Express 5 Backend:** MVC + Services + Repositories across 12 Mongoose 9 models; `bcryptjs` + rotating opaque refresh token family reuse detection + host-only cookies; Origin/CSRF, Express 5-safe NoSQL sanitizer, MongoDB TTL rate limiter; ACID `bookingVersion` transactional bookings (confirmed-only date blocking, idempotency keys); eligible unique reviews; unique favorites; server-side cached Nominatim geocoding; `StorageProvider` abstraction; admin moderation & `AuditLog`; idempotent 50-listing Pakistan seeder.
- **Phase 4 & 5 Next.js 16 Marketplace Frontend:** Warm Pakistani Hospitality design system (Indus Teal & Lahore Terracotta, Tailwind CSS v4); 8 original generated local hospitality photos; Homepage, Search/Filters/Pagination/MapLibre+OpenFreeMap split view (`/stays`), 5-photo Listing Detail (`/stays/[id]`), Help Center (`/help`), Auth (`/login`, `/register`), unified Guest/Host Dashboard (`/dashboard/*`), and Admin Dashboard (`/admin/*`).
- **Phase 6 AI Platform & AI Lab:** Provider-neutral LLM router (Gemini primary, opt-in Groq/OpenRouter `:free`, offline deterministic mock), mandatory PII redactor, MongoDB daily budgets, 7-doc RAG corpus + 768-dim embedding adapter + `AtlasVectorStore`, 4 bounded LangGraph.js agents (`Search Concierge`, `Help Assistant`, `Listing Writer`, `Moderation Assistant`), and live `/ai-lab` showcase.
- **Phase 7 & 8 Verification & Deployment Prep:** Unit tests, Supertest + `MongoMemoryReplSet` integration & ACID concurrency suite, 22 deterministic AI/RAG evals, GitHub Actions CI workflow, and complete architecture/security/deployment documentation.
