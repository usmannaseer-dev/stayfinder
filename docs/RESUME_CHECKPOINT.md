# StayFinder — Session Resume Checkpoint

> **Saved:** 2026-12-23 (Morning — before office)  
> **Project Root:** `d:\react\stayfinder`  
> **Git Branch:** `main` (local only; no remote pushed yet)  
> **Strict Isolation Rule:** `gemini-ai-platform` remains 100% untouched (separate GitHub repo, separate Vercel projects, separate MongoDB Atlas Project/M0 cluster, separate Google AI Studio project, separate secrets).

---

## 1. Current Verified State (Where We Stopped)

- **Codebase:** Full StayFinder monorepo (`packages/shared`, `apps/api`, `apps/web`) built and committed cleanly on local `main`.
- **Preview Servers:** Stopped cleanly (ports `3000` and `4000` freed).
- **Verified Passing Checks:**
  - `pnpm.cmd test` → **36 / 36 passed** (`15.00s`, 0 Mongoose warnings) — 7 unit + 7 Supertest/MongoMemoryReplSet integration/concurrency/rate-limit `429`/embedding tests + 22 AI/RAG evals.
  - `pnpm.cmd test:e2e` → **2 / 2 Playwright Chromium E2E suites passed** (`36.3s` at `1440×900` & `375×812`).
  - `pnpm.cmd lint` → **0 errors, 0 warnings**.
  - `pnpm.cmd typecheck` → **0 errors**.
  - `pnpm.cmd build` → `@stayfinder/shared`, `@stayfinder/api`, and `@stayfinder/web` (19 pages + `_not-found` + `proxy.ts`) built cleanly.
- **Not Yet Configured:** `.env` (no live Atlas URI / Gemini key yet), remote GitHub repository, and Vercel deployments.

---

## 2. Exact Starting Point for Tonight

When you return tonight, start right here:

### Step 1 — Dedicated StayFinder MongoDB Atlas M0 + Local `.env` (\$0)
1. In MongoDB Atlas, create a **new Atlas Project** named `stayfinder` (separate from `gemini-ai-platform`) → deploy an **M0 Free cluster** (`stayfinder-cluster`, region e.g. `ap-southeast-1`) → create DB user `stayfinder_app` with `readWrite` strictly on database `stayfinder`.
2. Copy `.env.example` → `.env` at `d:\react\stayfinder\.env` and fill in:
   - `MONGODB_URI` (from your new `stayfinder` cluster)
   - Fresh random `JWT_ACCESS_SECRET` & distinct `JWT_REFRESH_SECRET` (≥32 chars each)
   - `RATE_LIMIT_IP_SALT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
   - Optional: Dedicated StayFinder Google AI Studio project key (`GEMINI_API_KEY`, `LLM_PROVIDER=gemini`, `EMBEDDING_PROVIDER=gemini`, `LLM_MODEL=gemini-3.8-flash`)
3. Seed the real Atlas database and start live dev servers:
   ```powershell
   pnpm.cmd seed
   pnpm.cmd dev
   ```
4. Verify `http://localhost:4000/api/v1/health/ready` returns `200` and browse `http://localhost:3000`.

### Step 2 — Optional Live Vector Search & Gemini Verification
- In your `stayfinder` Atlas cluster, create the 2 Vector Search indexes (`listing_vector` and `knowledge_vector`) using the exact JSON definitions in `docs/DATABASE.md`, set `ATLAS_VECTOR_SEARCH_ENABLED=true`, and re-test `/ai-lab` with live Gemini free-tier calls.

### Step 3 — Standalone GitHub Repo & Dual Vercel Hobby Deployments (\$0)
Follow `docs/DEPLOYMENT.md`:
1. Create a brand-new standalone GitHub repository (`stayfinder`) and push `main`:
   ```powershell
   git remote add origin https://github.com/<your-handle>/stayfinder.git
   git push -u origin main
   ```
2. Create **two dedicated Vercel Hobby projects** from that repo:
   - `stayfinder-api` (Root Directory: `apps/api`)
   - `stayfinder-web` (Root Directory: `apps/web`, `API_URL=https://<stayfinder-api>.vercel.app`)
3. Run the post-deploy cookie-forwarding, login, search, map, booking request, and AI Lab checklist in `docs/DEPLOYMENT.md`.

---

## 3. Quick Prompt to Resume Tonight

Tell the agent tonight:
> *"Read `docs/RESUME_CHECKPOINT.md` and continue from Step 1."*
