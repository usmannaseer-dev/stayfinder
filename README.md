# StayFinder

A full-stack property and stay discovery marketplace for Pakistan (priced in `PKR`) built with **Next.js 16, React 19, TypeScript, Tailwind CSS v4, Express 5, MongoDB Atlas, MapLibre GL JS + OpenFreeMap, and LangGraph.js AI Agents + RAG** — designed from the ground up to run on **\$0 free-tier infrastructure**.

> **Live App:** [https://stayfinder-web-sepia.vercel.app](https://stayfinder-web-sepia.vercel.app)  
> **Live API Health:** [https://stayfinder-api-seven.vercel.app/api/v1/health/ready](https://stayfinder-api-seven.vercel.app/api/v1/health/ready)  
> **Source Repository:** [https://github.com/usmannaseer-dev/stayfinder](https://github.com/usmannaseer-dev/stayfinder) (Public · MIT [LICENSE](./LICENSE))  
> **Runtime Budget:** \$0 (GitHub Free · Vercel Hobby · MongoDB Atlas M0 Free · Google Gemini API Free Tier · OpenFreeMap · Nominatim). No credit card or paid services required.  
> **Reference Inspiration:** Informed by modern stay-marketplace UX patterns (Airbnb stays discovery & request-to-book flow) using an original StayFinder visual identity (*Indus Teal & Lahore Terracotta*), original copy, and locally stored licensed demo imagery.

---

## Live Application Links

### Public Marketplace, Company & AI Showcase
- **Home:** https://stayfinder-web-sepia.vercel.app
- **Browse Stays & Interactive Vector Map:** https://stayfinder-web-sepia.vercel.app/stays
- **About Us:** https://stayfinder-web-sepia.vercel.app/about
- **FAQ:** https://stayfinder-web-sepia.vercel.app/faq
- **Contact Us:** https://stayfinder-web-sepia.vercel.app/contact
- **Live Gemini AI Lab:** https://stayfinder-web-sepia.vercel.app/ai-lab
- **RAG Help Center:** https://stayfinder-web-sepia.vercel.app/help

### Authentication
- **Sign In (Users & Admin):** https://stayfinder-web-sepia.vercel.app/login
- **Create User Account:** https://stayfinder-web-sepia.vercel.app/register

### User Dashboard (Guest & Host)
*(Sign in or register an account at `/register` to access)*
- **Dashboard Overview:** https://stayfinder-web-sepia.vercel.app/dashboard
- **My Bookings & Incoming Host Requests:** https://stayfinder-web-sepia.vercel.app/dashboard/bookings
- **My Listings (Host):** https://stayfinder-web-sepia.vercel.app/dashboard/listings
- **Create Listing (with AI Listing Writer):** https://stayfinder-web-sepia.vercel.app/dashboard/listings/new
- **Saved Favorites:** https://stayfinder-web-sepia.vercel.app/dashboard/favorites
- **Profile & Password Security:** https://stayfinder-web-sepia.vercel.app/dashboard/profile

### Admin Panel
*(Requires signing in at `/login` with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` configured privately in your server environment — no credentials are stored in this repository)*
- **Admin Dashboard Overview:** https://stayfinder-web-sepia.vercel.app/admin
- **Listing Moderation Queue (+ AI Risk Scan):** https://stayfinder-web-sepia.vercel.app/admin/listings
- **User Management (Block / Unblock):** https://stayfinder-web-sepia.vercel.app/admin/users
- **All Platform Bookings:** https://stayfinder-web-sepia.vercel.app/admin/bookings
- **Audit Logs:** https://stayfinder-web-sepia.vercel.app/admin/audit

### Backend API & Source
- **API Readiness & Atlas Health:** https://stayfinder-api-seven.vercel.app/api/v1/health/ready
- **Public GitHub Repository:** https://github.com/usmannaseer-dev/stayfinder

---

## Core Features

### Marketplace & Discovery
- **Public Homepage & Discovery (`/`):** Segmented search pill, Pakistan city quick-picks (Lahore, Islamabad, Karachi, Hunza, Murree, Skardu), horizontal property-type category bar, and 12-item paginated stay grid.
- **Interactive Search & Split Vector Map (`/stays`):** URL-synced filters (`q`, `city`, `type`, `minPrice`, `maxPrice`, `guests`, `bedrooms`, `amenities`, `checkIn`, `checkOut`, `sort`, `bbox`, `page`), desktop split-screen **MapLibre GL JS + OpenFreeMap** map with PKR price pills and "Search this area", and mobile `375px` floating Map/List toggle.
- **Listing Detail PDP (`/stays/[id]`):** Server Component with dynamic SEO `generateMetadata()`, 5-photo bento hero & full-screen lightbox, amenities grid, confirmed calendar availability, sticky booking request widget (no payment collection), and verified guest reviews.
- **50 Idempotent Demo Stays:** Clearly marked seed listings across 10 Pakistani destinations (`isSeed: true`), zero fabricated reviews or badges, re-runnable without duplicating or removing user-created stays.

### Accounts, Bookings & Dashboards
- **Hardened Cookie Auth:** `bcryptjs` (cost 12), short-lived Access JWT (`15m`) + rotating 256-bit opaque Refresh Token (`7d`, SHA-256 hashed in MongoDB with token-family reuse detection), host-only `httpOnly` `SameSite=Lax` cookies, single-flight silent `401` refresh lock, CSRF Origin allowlist, and authenticated password changes.
- **ACID Concurrency-Safe Bookings:** Request-only lifecycle (`requested → confirmed | declined | cancelled | completed`) with confirmed-only date blocking, `Idempotency-Key` replay protection, and per-listing `bookingVersion` transaction locking that atomically auto-declines competing overlapping requests.
- **Unified User Dashboard (`/dashboard/*`):** Guest trips, incoming Host requests (Confirm/Decline/Complete), Host listing Create & Edit (with interactive `LocationPickerMap`, server-side cached Nominatim geocoding, and AI Listing Writer), Favorites, and Profile/Security.
- **Admin Dashboard (`/admin/*`):** Platform KPIs & Atlas M0 storage snapshot, Listing Moderation Queue (Approve/Reject + advisory AI Risk Scan), User Block/Unblock (immediate session revocation), Bookings oversight, and immutable `AuditLog`.

### AI Platform, Floating Concierge & Portfolio AI Lab (`/ai-lab`)
Bounded **LangGraph.js** workflows with mandatory pre-egress PII redaction, MongoDB atomic daily free-tier quotas, and graceful deterministic fallbacks when quotas are exhausted:
1. **StayFinder AI Concierge (Global Floating Chatbot):** Accessible across all pages with 25 categorized suggested questions, natural-language stay search, context-aware property Q&A, authenticated personal booking/favorite lookup, and hybrid-reranked RAG over 8 StayFinder policy docs (`knowledge_vector`).
2. **Search Concierge (`/ai-lab`):** Natural-language PKR stay search over verified approved MongoDB records.
3. **RAG Help Assistant (`/ai-lab`):** Role-filtered retrieval over approved Markdown policies with verifiable chunk citations and "I don't know" refusal.
4. **Listing Writer:** Fact-checked host drafts with deterministic `fact_audit` preventing invented amenities or unverified badges.
5. **Moderation Assistant (Admin-Only):** Advisory risk & vector similarity scan (`listing_vector`) that never auto-mutates listing status.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, TanStack Query v5, Zustand v5, React Hook Form v7 + Zod v4 |
| Maps & Geocoding | MapLibre GL JS v6 + OpenFreeMap public styles; server-side cached Nominatim (`1 req/s` throttle) |
| Backend | Node.js 24 LTS, Express 5 (MVC + Services + Repositories), TypeScript, Mongoose 9 |
| Database & Vectors | MongoDB Atlas M0 Free (12 collections + 2 Vector Search indexes: `listing_vector`, `knowledge_vector`) |
| AI & Agents | LangGraph.js v1.8, Gemini API free tier (`gemini-embedding-001` @ 768 dims + active free Flash model), opt-in Groq / OpenRouter `:free` fallbacks |
| Testing | Vitest v5, Supertest v7 (`MongoMemoryReplSet`), Playwright v1.66 (Chromium `1440px` & `375px`) |
| Hosting | GitHub Free + Vercel Hobby (`stayfinder-web` & `stayfinder-api`) |

---

## Local Setup

### Prerequisites
- Node.js `22.14+` (recommended: Node `24` LTS per `.nvmrc`)
- `pnpm` `10.x` (`npm install -g pnpm@10.30.3`)
- Dedicated **MongoDB Atlas M0 Free** cluster (for persistent local dev) and optional free **Google AI Studio** `GEMINI_API_KEY`

### 1. Clone & Install
```bash
git clone https://github.com/usmannaseer-dev/stayfinder.git
cd stayfinder
pnpm install
```

### 2. Add Your Own Free-Tier Keys & Environment File (Required)

> **Important Security & Free-Tier Notice:**  
> This repository intentionally contains **no `.env` file, no API keys, no database credentials, and no passwords**. Free-tier services (Google Gemini API, MongoDB Atlas M0) enforce strict per-account quota limits, so **every developer must create and configure their own free-tier keys**. Paid plans or credit cards are **not** required.

**Exact file path to create (repository root, gitignored):**
- Template file (committed, placeholders only): `./.env.example`
- Your private local config file (never committed): `./.env` (i.e. `<project-root>/.env`)

Create your local `.env` from the template:
```bash
cp .env.example .env
```

Then open `./.env` and fill in your own free-tier values:

| Variable in `./.env` | Where to Get It (\$0 Free Tier) | Notes |
|---|---|---|
| `MONGODB_URI` | Create a free **M0 cluster** at https://cloud.mongodb.com → **Connect → Drivers** | Create a DB user with `readWrite` on database `stayfinder`. |
| `GEMINI_API_KEY` | Create a free key at https://aistudio.google.com/apikey (no billing account needed) | Also set `LLM_PROVIDER=gemini`, `LLM_MODEL=gemini-3.5-flash-lite`, and `EMBEDDING_PROVIDER=gemini` in `./.env`. Leave blank and keep `LLM_PROVIDER=mock` / `EMBEDDING_PROVIDER=mock` to run offline without any external AI key. |
| `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` | Generate two **different** 64-char random hex strings locally: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` | Must be distinct and ≥ 32 characters. |
| `RATE_LIMIT_IP_SALT` | Generate a random string locally with the same command | Used to hash IPs for serverless rate limiting. |
| `ADMIN_EMAIL` & `ADMIN_PASSWORD` | Choose your own local admin email and strong password (8–72 chars) | Used once by `pnpm seed` to bootstrap your admin user. |

**Where to add keys for Vercel deployment (never in Git):**
- Go to **Vercel Dashboard → `stayfinder-api` → Settings → Environment Variables** and add your secrets (`MONGODB_URI`, `GEMINI_API_KEY`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `RATE_LIMIT_IP_SALT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) marked as **Sensitive**.
- Do **not** add any secrets to `stayfinder-web` or prefix any secret with `NEXT_PUBLIC_`.

### 3. Seed & Run Locally
```bash
pnpm seed      # Bootstraps your admin user, seeds 50 Pakistan demo stays, ingests RAG corpus
pnpm dev       # Starts API (http://localhost:4000) + Web (http://localhost:3000)
```

### 4. Verify Quality, Tests & Live Gemini Integration
```bash
pnpm typecheck     # Strict TypeScript checks across shared, api, web
pnpm lint          # ESLint across all packages
pnpm build         # Production builds for shared, api, web
pnpm test          # Unit + Supertest/MongoMemoryReplSet concurrency + 22 AI/RAG evals
pnpm e2e           # Chromium Playwright E2E at 1440x900 & 375x812 (self-contained)
pnpm verify:live   # Live Gemini API generation + embeddings + Atlas M0 verification
```

---

## Free-Tier Deployment (\$0)

Full step-by-step instructions are documented in [docs/FREE_TIER_DEPLOYMENT.md](./docs/FREE_TIER_DEPLOYMENT.md) and [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md):
1. Provision a dedicated **MongoDB Atlas Project + M0 Free cluster** and optional 2 Atlas Vector Search indexes (`listing_vector`, `knowledge_vector`).
2. Create **two Vercel Hobby projects** from this monorepo:
   - `stayfinder-api` (Root Directory: `apps/api`)
   - `stayfinder-web` (Root Directory: `apps/web`, with server-only `API_URL` pointing to `stayfinder-api` for the same-origin `/api/*` rewrite)
3. Set all secrets privately in Vercel Project Settings (never commit secrets or expose them via `NEXT_PUBLIC_*`).

---

## Documentation Index

- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Request flow & monorepo architecture
- [docs/DATABASE.md](./docs/DATABASE.md) — 12 Mongoose schemas, regular indexes & Atlas Vector Search JSON definitions
- [docs/API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md) — Complete `/api/v1` REST API contract
- [docs/SECURITY.md](./docs/SECURITY.md) & [docs/SECURITY_AUDIT.md](./docs/SECURITY_AUDIT.md) — Threat model, auth cookies & secret-scan audit
- [docs/AI_AGENTS.md](./docs/AI_AGENTS.md) & [docs/LIVE_GEMINI_VERIFICATION.md](./docs/LIVE_GEMINI_VERIFICATION.md) — Agents, RAG & live verification status
- [docs/FREE_TIER_DEPLOYMENT.md](./docs/FREE_TIER_DEPLOYMENT.md) & [docs/FREE_TIER_LIMITS.md](./docs/FREE_TIER_LIMITS.md) — Verified \$0 quotas & deployment guide
- [docs/TESTING.md](./docs/TESTING.md) & [docs/PRODUCTION_VERIFICATION.md](./docs/PRODUCTION_VERIFICATION.md) — Measured test & production readiness reports
- [README_DEVELOPMENT.md](./README_DEVELOPMENT.md) — Contributor extension guide
