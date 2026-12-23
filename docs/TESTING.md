# StayFinder — Testing & Verification Report

> **Last Verified:** 2026-12-23  
> **Runtime:** Windows, Node `v26.13.0`, `pnpm 10.30.3`, Vitest `5.1.2`, Supertest `7.3.2`, Playwright `1.66.1` (Chromium `161.0.8219.4`), `mongodb-memory-server` (`MongoMemoryReplSet` MongoDB `7.0.24`).

---

## 1. Executed Commands & Verified Results

| Command | Outcome | Measured Result |
|---|---|---|
| `pnpm test` | **PASS** | **3 / 3 test files · 36 / 36 tests passed** (`15.00s`, **0 Mongoose warnings**) |
| `pnpm test:e2e` | **PASS** | **2 / 2 Playwright Chromium E2E suites passed** (`36.3s` at `1440×900` & `375×812`) |
| `pnpm lint` | **PASS** | **0 errors, 0 warnings** across `shared`, `api`, `web` |
| `pnpm typecheck` | **PASS** | **0 TypeScript errors** across `shared`, `api`, `web` |
| `pnpm build` | **PASS** | `@stayfinder/shared`, `@stayfinder/api` (`dist/app.js` 207.10 KB), `@stayfinder/web` (Next.js 16.5.3 Turbopack, 19 pages + `_not-found` + `proxy.ts`) built cleanly |

---

## 2. Verified Test Coverage Breakdown

### A. Unit Tests (`apps/api/tests/unit/security-and-domain.test.ts` — 7 / 7 passed)
- `bcryptjs` password hashing/verification & 72-byte Zod password guard.
- Strict Zod mass-assignment rejection (`role: 'admin'`, `status: 'approved'`).
- Express 5-safe NoSQL `$`/`.` key stripping & dangerous query detection.
- Pre-egress PII & secret redaction (emails, Pakistani `+92`/`03xx` phones, CNICs, JWTs, API keys).
- XML closing-tag escaping for prompt injection defense.
- UTC midnight half-open booking night math & invalid range rejection.
- Listing Writer `fact_audit` catching invented pools, breakfast, parking, and Superhost/Verified claims.

### B. API Integration, Security, Rate-Limit & ACID Concurrency (`apps/api/tests/integration/api.integration.test.ts` — 7 / 7 passed)
- `/api/v1/health/live` & `/api/v1/health/ready` on live `MongoMemoryReplSet`.
- Idempotent 50-listing Pakistan seeder: verifies exactly `50` seed-owned records (`isSeed: true`), re-runs without duplicates, preserves user listings (`totalCount: 51`), and populates embeddings (`embeddingStatus: 'ready'` on all 50).
- Register, generic 401 invalid login, `httpOnly` cookie issuance, atomic refresh rotation, **token reuse family revocation (`REFRESH_REUSE_DETECTED`)**, and post-revocation rejection.
- CSRF cross-origin rejection (`403 CSRF_REJECTED`), RBAC `403` on `/admin/stats` & `/ai/moderate`, admin user blocking with immediate live session cutoff (`403`).
- Listing filters (`city=Lahore`), MapLibre geospatial `bbox` query, host listing creation (`status: 'pending'`), cross-user edit denial (`403`), and admin approval.
- **ACID Concurrency & Social Integrity:** `Idempotency-Key` replay (`201` → `200`), simultaneous overlapping host confirmations (`Promise.all` → `[200, 409]`), post-confirmation overlap rejection (`409`), favorites uniqueness, review eligibility denial (`403`) vs completed-stay approval (`201`), duplicate review rejection (`409`), and listing rating aggregate sync.
- **MongoDB TTL Atomic Rate Limiter:** Directly verifies HTTP `429 RATE_LIMITED` + `Retry-After` header enforcement once threshold is exceeded.

### C. Deterministic AI & RAG Evaluation Suite (`apps/api/src/ai/evals/deterministic.eval.test.ts` — 22 / 22 passed)
- RAG booking & cancellation retrieval with exact verified `chunkId` citations (`E01`, `E02`).
- Fabricated citation stripping & refusal (`E03`), idempotent `contentHash` ingestion (`E04`).
- Out-of-scope refusal & insufficient-evidence guardrail (`E05`, `E06`).
- **Cross-role RAG isolation:** normal `user` cannot retrieve `admin-moderation-sop` (`ADMIN-SOP-904`), while `admin` can (`E07`, `E08`).
- Cross-user `ChatSession` & `AgentRun` feedback isolation (`E09`, `E10`).
- Moderation Assistant RBAC denial (`E11`) and non-mutating high-risk flagging (`E12`).
- Search Concierge grounding on approved PKR stays, pending exclusion, and honest empty state (`E13–E15`).
- Listing Writer hallucination audit & PII scrubbing (`E16`, `E17`).
- Prompt injection defense (`E18`), 0-retry `429` failover (`E19`), deterministic DB search & RAG excerpt degradation on outage (`E20`, `E21`), and JWT redaction (`E22`).

### D. Real Chromium Playwright E2E (`e2e/stayfinder.spec.ts` — 2 / 2 passed against live `next start` + Express 5 + `MongoMemoryReplSet`)
- **Desktop `1440×900` (`13.4s`):** Homepage renders 50 seeded Pakistan stays → `/stays?city=Lahore` filters 12 stays → `/stays/[slug]` verifies SSR dynamic `<title>` SEO metadata → Next.js 16 `proxy.ts` redirects anonymous `/dashboard` to `/login?next=%2Fdashboard` → Register + **full page reload** confirms `httpOnly` cookie session persistence through Next.js `/api/*` rewrite → Booking request submitted & visible in `/dashboard/bookings` → Create stay with AI Listing Writer → **Edit stay on `/dashboard/listings/[id]/edit`** → AI Lab Search Concierge & RAG Help Assistant + non-admin Moderation RBAC lock → Logout → Admin login → AI Risk Scan & Approve listing.
- **Mobile `375×812` (`2.9s`):** Zero horizontal overflow on `/`, `/stays?city=Hunza` filters 4 Hunza stays, floating **"Show Map" ↔ "Show List"** toggle works, and `/stays/[slug]` displays sticky bottom booking bar.

---

## 3. Still Pending External Credentials / User Authorization
- **Dedicated MongoDB Atlas M0 Connection & Vector Indexes:** Pending `.env` configuration with your isolated `stayfinder` Atlas Project/Cluster.
- **Live Gemini API Smoke Eval:** Pending a dedicated StayFinder `GEMINI_API_KEY`.
- **Production Vercel Cookie-Proxy Verification & Lighthouse Mobile Audit:** Pending user-authorized GitHub push and dual Vercel deployment (`docs/DEPLOYMENT.md`).
