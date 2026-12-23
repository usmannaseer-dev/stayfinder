# StayFinder — \$0 Free-Tier Deployment Guide

> **Budget Mandate:** \$0 runtime cost. No credit card, no billing upgrades, no paid APIs, no trials that auto-convert to paid plans.  
> **Strict Isolation:** StayFinder uses its own standalone public GitHub repo (`stayfinder`), dedicated Vercel Hobby projects (`stayfinder-api`, `stayfinder-web`), dedicated MongoDB Atlas Project/M0 cluster (`stayfinder`), and dedicated Google AI Studio project — completely separate from `gemini-ai-platform`.

---

## 1. Account & Tool Readiness Observed (2026-12-23)

| Service | Observed Access in Environment | Plan / Cost | Status |
|---|---|---|---|
| **Vercel** | Authenticated via Vercel MCP (`usmannaseerqureshi-1046`, GitHub namespace `usmannaseer-dev` connected) | **Hobby (\$0)**, `excessBillingEnabled: false` | Ready once GitHub repo & live Gemini/Atlas pass |
| **GitHub** | `gh` CLI not installed locally (`GH_CMD=no`); Git credential manager present | **GitHub Free (\$0)** | Create public `stayfinder` repo (or install/login `gh`) & push `main` |
| **MongoDB Atlas** | `atlas` CLI not installed; no `MONGODB_URI` in `.env` | **Atlas M0 Free (\$0)** — 1 M0 per Atlas Project (up to 250 projects/account) | User creates dedicated `stayfinder` Atlas Project + M0 cluster |
| **Google Gemini API** | No `GEMINI_API_KEY` in `.env` | **AI Studio Free Tier (\$0)** — no billing account linked | User creates dedicated StayFinder AI Studio project key |
| **OpenFreeMap / Nominatim** | No API key required | **\$0 Public Free** | Configured & tested |

---

## 2. Step-by-Step Zero-Cost Launch Checklist

### Step A: Dedicated MongoDB Atlas M0 (`stayfinder`)
1. In MongoDB Atlas, click **New Project** → name it `stayfinder`.
2. Deploy an **M0 Free** cluster (`stayfinder-cluster`, AWS `ap-southeast-1` Singapore matching Vercel `sin1`).
3. Network Access: allow `0.0.0.0/0` (required for Vercel serverless dynamic IPs) with strong least-privilege DB credentials.
4. Database Access: create user `stayfinder_app` with `readWrite` strictly on database `stayfinder`.
5. Optional Vector Search: create the 2 Vector Search indexes (`listing_vector` on `listings`, `knowledge_vector` on `knowledgechunks`) using the JSON definitions in [docs/DATABASE.md](./DATABASE.md). Leave the 3rd M0 Search/Vector slot free.

### Step B: Dedicated StayFinder Gemini API Key & Local Live Verification
1. Open Google AI Studio, create a new project dedicated to StayFinder (**do not link a Cloud billing account**), and generate an API key.
2. Copy `.env.example` to `.env` locally (never commit `.env`), paste `MONGODB_URI` and `GEMINI_API_KEY`, generate fresh 32+ char `JWT_ACCESS_SECRET` & distinct `JWT_REFRESH_SECRET`, and set `LLM_PROVIDER=gemini`, `EMBEDDING_PROVIDER=gemini`.
3. Run:
   ```powershell
   pnpm.cmd seed
   pnpm.cmd verify:live
   ```
   Confirm **every row in `pnpm.cmd verify:live` returns `PASS`** before deploying.

### Step C: Public GitHub Repository (`stayfinder`)
1. Optionally hide your personal email in Git commits:
   ```powershell
   git config user.email "191529695+usmannaseer-dev@users.noreply.github.com"
   ```
2. Create a brand-new **Public** repository `https://github.com/usmannaseer-dev/stayfinder` (MIT License already included at `LICENSE`).
3. Verify `git status` shows zero `.env` files, then push:
   ```powershell
   git remote add origin https://github.com/usmannaseer-dev/stayfinder.git
   git push -u origin main
   ```
4. Verify `https://github.com/usmannaseer-dev/stayfinder` loads in an incognito browser without signing in.

### Step D: Dual Vercel Hobby Projects (One Monorepo)
Create two separate Vercel projects on your **Hobby** plan linked to `usmannaseer-dev/stayfinder`:
1. **`stayfinder-api`**:
   - Root Directory: `apps/api` (enable "Include files outside root")
   - Build Command: `pnpm --filter @stayfinder/shared build && pnpm --filter @stayfinder/api build`
   - Node.js Version: `24.x`
   - Environment Variables (Secret, Production): `NODE_ENV=production`, `MONGODB_URI`, `CLIENT_URL=https://stayfinder-web.vercel.app` (exact assigned URL), `API_URL=https://stayfinder-api.vercel.app`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `RATE_LIMIT_IP_SALT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `LLM_PROVIDER=gemini`, `LLM_MODEL`, `GEMINI_API_KEY`, `EMBEDDING_PROVIDER=gemini`, `EMBEDDING_MODEL=gemini-embedding-001`, `EMBEDDING_DIMENSIONS=768`, `ATLAS_VECTOR_SEARCH_ENABLED=true` (if Vector indexes created).
2. **`stayfinder-web`**:
   - Root Directory: `apps/web` (enable "Include files outside root")
   - Build Command: `pnpm --filter @stayfinder/shared build && pnpm --filter @stayfinder/web build`
   - Node.js Version: `24.x`
   - Environment Variables (Production):
     - Server-only: `API_URL=https://<stayfinder-api-url>.vercel.app` (NEVER `NEXT_PUBLIC_*`)
     - Public: `NEXT_PUBLIC_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty`, `NEXT_PUBLIC_APP_NAME=StayFinder`

---

## 3. Free-Tier Limitations & Mitigations
- **Atlas M0 30-day inactivity auto-pause:** Resume `stayfinder-cluster` in Atlas console ~5 minutes before demos; `/api/v1/health/ready` surfaces `503` cleanly when paused.
- **Atlas M0 512 MB / 100 ops/s / 3 Search-Vector index cap:** 2 Vector indexes used; TTL pruning on `refresh_tokens`, `chat_sessions`, `agent_runs`, `rate_limit_buckets`, `geocode_caches`; no DB rate-limit writes on public GETs.
- **Gemini Free Tier RPM/RPD caps & privacy:** Per-user (`25/day`) & global (`400/day`) MongoDB budgets, 0-retry `429` failover, deterministic search/RAG fallbacks, and mandatory `redactPii()` pre-egress.
- **Vercel Hobby non-commercial terms & 4 Active CPU-hrs/mo:** Portfolio use only; bounded LangGraph runs (`<=5` steps); `next.config.ts` rewrites avoid double-function invocations.
