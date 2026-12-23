# StayFinder — GitHub, MongoDB Atlas & Dual Vercel Deployment Guide

> **Strict Isolation Policy:** StayFinder is completely independent of `gemini-ai-platform`. Never connect StayFinder to `gemini-ai-platform`'s GitHub repository, Vercel project, MongoDB database, or secrets.

## 1. Dedicated MongoDB Atlas Setup (\$0)
1. Sign into your MongoDB Atlas account and create a **new Atlas Project** named `stayfinder` (Atlas allows 1 M0 Free cluster per Project, up to 250 Projects per account).
2. Deploy an **M0 Free** cluster (`stayfinder-cluster`) in a region close to Vercel (e.g., `ap-southeast-1` Singapore matching `sin1`).
3. Create a least-privilege database user (`stayfinder_app`) restricted strictly to `readWrite` on database `stayfinder`.
4. Copy the connection string into StayFinder's `.env` (`MONGODB_URI`) and Vercel `stayfinder-api` Production Secrets.
5. (Optional for live Vector Search) Create the two Vector Search indexes (`listing_vector` and `knowledge_vector`) documented in `docs/DATABASE.md` and set `ATLAS_VECTOR_SEARCH_ENABLED=true`.
6. **Pre-Demo Resume Note:** Atlas M0 pauses automatically after 30 days of zero traffic. Resume `stayfinder-cluster` in the Atlas Console 5 minutes before portfolio demos; `/api/v1/health/ready` surfaces `503` cleanly if paused.

## 2. Dedicated GitHub Repository
1. Create a new standalone GitHub repository (e.g., `<your-handle>/stayfinder`).
2. Verify `git status` contains zero `.env` or secret files.
3. Add remote and push `main` only after your review:
   ```bash
   git remote add origin https://github.com/<your-handle>/stayfinder.git
   git push -u origin main
   ```

## 3. Dual Dedicated Vercel Hobby Projects (One Monorepo)

### Project A: `stayfinder-api` (Backend)
- **Root Directory:** `apps/api` (enable "Include files outside root")
- **Build Command:** `pnpm --filter @stayfinder/shared build && pnpm --filter @stayfinder/api build`
- **Node.js Version:** `24.x` (Fluid Compute enabled via `apps/api/vercel.json`)
- **Secrets (Production):** `NODE_ENV=production`, `MONGODB_URI`, `CLIENT_URL=https://<stayfinder-web>.vercel.app`, `API_URL=https://<stayfinder-api>.vercel.app`, freshly generated `JWT_ACCESS_SECRET` (>=32 chars), distinct `JWT_REFRESH_SECRET` (>=32 chars), `RATE_LIMIT_IP_SALT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `LLM_PROVIDER`, `LLM_MODEL`, `GEMINI_API_KEY` (from a dedicated StayFinder Google AI Studio project), `EMBEDDING_PROVIDER`, `EMBEDDING_MODEL=gemini-embedding-001`, `EMBEDDING_DIMENSIONS=768`, `ATLAS_VECTOR_SEARCH_ENABLED`.

### Project B: `stayfinder-web` (Frontend)
- **Root Directory:** `apps/web` (enable "Include files outside root")
- **Build Command:** `pnpm --filter @stayfinder/shared build && pnpm --filter @stayfinder/web build`
- **Node.js Version:** `24.x`
- **Env Vars (Production):**
  - Server-only: `API_URL=https://<stayfinder-api>.vercel.app` (NEVER `NEXT_PUBLIC_*`)
  - Public: `NEXT_PUBLIC_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty`, `NEXT_PUBLIC_APP_NAME=StayFinder`

## 4. Production Readiness & Post-Deploy Verification Checklist
- [ ] Run `pnpm seed` once against the dedicated `stayfinder` Atlas database (confirms 50 seed listings + admin bootstrap + RAG corpus).
- [ ] Verify `GET https://<stayfinder-web>/api/v1/health/live` and `/health/ready` return `200`.
- [ ] Verify browser `POST /api/v1/auth/login` sets host-only `sf_access` and `sf_refresh` cookies through the Next.js rewrite with `Cache-Control: private, no-cache, no-store, max-age=0`.
- [ ] Verify page reload persists session (`/api/v1/auth/me`), refresh rotates cookies, and logout clears cookies.
- [ ] Verify public `/stays` search, MapLibre vector tiles + attribution, listing detail, booking request, and `/ai-lab`.
- [ ] Confirm `gemini-ai-platform` deployment and database remain 100% untouched.
