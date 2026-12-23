# StayFinder — \$0 Free-Tier Deployment Guide & Provisioned Infrastructure

> **Budget Mandate:** \$0 runtime cost. No credit card, no billing upgrades, no paid APIs, no trials that auto-convert to paid plans.  
> **Strict Isolation:** StayFinder uses its own standalone public GitHub repo (`stayfinder`), dedicated Vercel Hobby projects (`stayfinder-api`, `stayfinder-web`), dedicated MongoDB Atlas Project/M0 cluster (`stayfinder`), and dedicated Google AI Studio project (`stayfinder-free`) — completely separate from `gemini-ai-platform`.

---

## 1. Provisioned \$0 Production Infrastructure (Verified 2026-12-23)

| Service | Resource / URL | Plan / Cost | Region / Spec | Status |
|---|---|---|---|---|
| **GitHub** | `https://github.com/usmannaseer-dev/stayfinder` (`Public`, MIT License) | **GitHub Free (\$0)** | `main` branch | **LIVE & PUBLIC** |
| **Vercel Frontend** | `https://stayfinder-web-sepia.vercel.app` (`stayfinder-web`, Next.js 16) | **Vercel Hobby (\$0)**, `excessBillingEnabled: false` | `sin1` (Singapore), Fluid Compute | **READY & VERIFIED** |
| **Vercel Backend** | `https://stayfinder-api-seven.vercel.app` (`stayfinder-api`, Express 5) | **Vercel Hobby (\$0)**, `excessBillingEnabled: false` | `sin1` (Singapore), Fluid Compute | **READY & VERIFIED** |
| **MongoDB Atlas** | Dedicated Project `stayfinder` → Cluster `stayfinder-cluster` (DB `stayfinder`) | **Atlas M0 Free (\$0/hr)** | AWS `ap-southeast-1` (Singapore), 512 MB, 3-node Replica Set, MongoDB `8.0.40` | **ACTIVE & VERIFIED** |
| **Atlas Vector Search** | `listing_vector` (`stayfinder.listings`) & `knowledge_vector` (`stayfinder.knowledgechunks`) | **M0 Free (2 of 3 slots)** — Bring Your Own Embeddings (\$0) | `768` dims, `cosine` | **READY & QUERYABLE** |
| **Google Gemini API** | Dedicated Project `stayfinder-free` (no billing linked) | **AI Studio Free Tier (\$0)** | `gemini-3.5-flash-lite` + `gemini-embedding-001` (`768` dims) | **LIVE & VERIFIED** |
| **Maps & Geocoding** | OpenFreeMap (`tiles.openfreemap.org`) + Nominatim (server-side cached, `1 req/s`) | **\$0 Public Free** | MapLibre GL JS v6 same-origin worker | **LIVE & VERIFIED** |

---

## 2. Reproducing a \$0 Deployment (For Forking / Reuse)

### Step A: Dedicated MongoDB Atlas M0 (`stayfinder`)
1. In MongoDB Atlas, create a new project `stayfinder` and deploy an **M0 Free** cluster (`ap-southeast-1` Singapore to co-locate with Vercel `sin1`).
2. Add least-privilege database user `stayfinder_app` with `readWrite` strictly on database `stayfinder`.
3. Under Network Access, add `0.0.0.0/0` (required for Vercel serverless dynamic IPs).
4. Run `pnpm seed` locally to bootstrap the admin account, seed the 50 Pakistan demo stays with 768-dim embeddings, and ingest the 15 RAG knowledge chunks.
5. Create the 2 free Vector Search indexes (`listing_vector`, `knowledge_vector`, Bring Your Own Embeddings) using the JSON definitions in [docs/DATABASE.md](./DATABASE.md).

### Step B: Dedicated Free Gemini API Key & Live Verification
1. Open Google AI Studio, create a dedicated project with **no billing account linked**, and generate an API key.
2. Copy `.env.example` to `.env` (never commit `.env`), configure `MONGODB_URI`, `GEMINI_API_KEY`, fresh 32+ char distinct `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`, `LLM_PROVIDER=gemini`, `LLM_MODEL=gemini-3.5-flash-lite`, `EMBEDDING_PROVIDER=gemini`, `ATLAS_VECTOR_SEARCH_ENABLED=true`.
3. Run `pnpm verify:live` and confirm all 6 live checks return `PASS`.

### Step C: Dual Vercel Hobby Projects (Monorepo)
Link your GitHub fork to two Vercel Hobby projects:
1. **`stayfinder-api`** (`rootDirectory: "apps/api"`, Framework: `Express`, `sourceFilesOutsideRootDirectory: true`, `ssoProtection: preview`):
   - `apps/api/vercel.json` builds `@stayfinder/shared` then `@stayfinder/api` and pins region `sin1`.
   - Set all secret env vars as `Sensitive` in Vercel Project Settings (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `RATE_LIMIT_IP_SALT`, `ADMIN_PASSWORD`, `GEMINI_API_KEY`) plus `NODE_ENV=production`, `CLIENT_URL`, `CLIENT_ALLOWED_ORIGINS`, `API_URL`, `LLM_PROVIDER=gemini`, `LLM_MODEL=gemini-3.5-flash-lite`, `EMBEDDING_PROVIDER=gemini`, `EMBEDDING_MODEL=gemini-embedding-001`, `EMBEDDING_DIMENSIONS=768`, `ATLAS_VECTOR_SEARCH_ENABLED=true`.
2. **`stayfinder-web`** (`rootDirectory: "apps/web"`, Framework: `Next.js`, `sourceFilesOutsideRootDirectory: true`, `ssoProtection: preview`):
   - `apps/web/vercel.json` builds `@stayfinder/shared` then `@stayfinder/web` (with `prebuild` copying `maplibre-gl-worker.mjs` to `public/maplibre/`) and pins region `sin1`.
   - Set only non-secret env vars: `API_URL=https://<your-api>.vercel.app` (server-only rewrite target), `CLIENT_URL=https://<your-web>.vercel.app`, `NEXT_PUBLIC_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty`, `NEXT_PUBLIC_APP_NAME=StayFinder`.

---

## 3. Free-Tier Limitations & Mitigations
- **Atlas M0 30-day inactivity auto-pause:** Resume `stayfinder-cluster` in Atlas console ~5 minutes before demos; `/api/v1/health/ready` surfaces `503` cleanly when paused.
- **Atlas M0 512 MB / 100 ops/s / 3 Search-Vector index cap:** Uses 2 of 3 Vector Search slots (3rd reserved for zero-downtime rebuilds); TTL pruning on `refresh_tokens`, `chat_sessions`, `agent_runs`, `rate_limit_buckets`, `geocode_caches`.
- **Gemini Free Tier RPM/RPD caps & privacy:** Per-user (`25/day`) & global (`400/day`) MongoDB budgets, 0-retry `429` failover, deterministic search/RAG fallbacks, and mandatory `redactPii()` pre-egress.
- **Vercel Hobby non-commercial terms & 4 Active CPU-hrs/mo:** Portfolio use only; bounded LangGraph runs (`<=5` steps); `next.config.ts` rewrites avoid double-function invocations.
