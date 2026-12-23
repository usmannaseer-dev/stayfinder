# StayFinder — Live Gemini API & Atlas Verification Report

> **Verified Date:** 2026-12-23  
> **Verification Command:** `pnpm verify:live` ([apps/api/src/ai/evals/liveVerify.ts](../apps/api/src/ai/evals/liveVerify.ts))  
> **Policy:** Mock responses are **never** counted as live Gemini integration. Any check lacking live free-tier credentials is honestly marked `BLOCKED`.

---

## 1. Live Integration Verification Matrix

| Check | Status | Actual Measured Evidence |
|---|---|---|
| **Live Gemini generation** | **BLOCKED** | No dedicated StayFinder `GEMINI_API_KEY` is configured in local `.env` or environment (`ENV_FILE=False`, `HAS_GEMINI_ENV=False`). Reusing `gemini-ai-platform` credentials is strictly prohibited. |
| **Live Gemini embeddings** | **BLOCKED** | Requires dedicated StayFinder `GEMINI_API_KEY` (`gemini-embedding-001` @ 768 dims). |
| **MongoDB Atlas M0 connection** | **BLOCKED** | No dedicated StayFinder `MONGODB_URI` is configured in local `.env` (`HAS_MONGO_ENV=False`). Reusing `gemini-ai-platform`'s database is strictly prohibited. |
| **Atlas vector retrieval** | **BLOCKED** | Requires dedicated StayFinder Atlas M0 cluster + 2 Vector Search indexes (`listing_vector`, `knowledge_vector`). |
| **RAG grounded responses (live)** | **BLOCKED** | Requires both live `GEMINI_API_KEY` and live `MONGODB_URI`. |
| **Quota / error handling** | **PASS** | Verified via unit tests + `liveVerify.ts` (invalid API key `403`, rate limit `429` with 0 retries + immediate failover, total outage deterministic degradation, and zero API-key leakage in errors/logs). |
| **Deterministic mocked AI/RAG evals** | **PASS (Mock Only — Not Live)** | `22 / 22` deterministic Vitest cases passing (RAG citations, fabricated-citation stripping, unknown refusal, cross-role isolation `ADMIN-SOP-904`, cross-user session isolation, Moderation RBAC & non-mutation, Search Concierge grounding, Listing Writer `fact_audit`, prompt injection defense). |

---

## 2. Verified Code Readiness for Live Gemini Free Tier

Inspected [apps/api/src/ai/llm/adapters.ts](../apps/api/src/ai/llm/adapters.ts), [apps/api/src/ai/rag/embedding.adapter.ts](../apps/api/src/ai/rag/embedding.adapter.ts), [apps/api/src/ai/llm/router.ts](../apps/api/src/ai/llm/router.ts), and all 4 LangGraph.js workflows:
- Uses server-side `x-goog-api-key` header (never query-string `?key=...` and never exposed to frontend bundles).
- Mandatory `redactPii()` pre-egress before every Gemini generation and embedding request (protects privacy under Google AI Studio free-tier terms).
- `LLM_MODEL` is environment-configurable (targets active free-tier Flash model rather than retired `gemini-2.5-flash`).
- `GeminiEmbeddingAdapter` enforces `outputDimensionality: 768` + L2 normalization and verifies returned dimensions before persistence.
- All `/api/v1/ai/*` endpoints enforce cookie JWT authentication (`authenticate`), admin RBAC on `/ai/moderate` (`requireRole('admin')`), MongoDB TTL burst rate limiting (`aiBurstLimiter`), and per-user/global daily budgets (`RateLimitBucket`).

---

## 3. How to Unblock & Run Live Verification (Zero Cost)

1. Create a **new Google AI Studio project** dedicated strictly to StayFinder (no billing linked) and copy its free-tier API key into `d:\react\stayfinder\.env` (`GEMINI_API_KEY=...`, `LLM_PROVIDER=gemini`, `EMBEDDING_PROVIDER=gemini`, `LLM_MODEL=gemini-3.8-flash` or active free Flash model in your AI Studio dashboard).
2. Create a **new MongoDB Atlas Project (`stayfinder`) + M0 Free cluster**, add a least-privilege user (`stayfinder_app` on DB `stayfinder`), and set `MONGODB_URI=...` in `.env`.
3. Run:
   ```powershell
   pnpm.cmd seed
   pnpm.cmd verify:live
   ```
4. Once `pnpm.cmd verify:live` exits `0` with all 6 rows `PASS`, update this report and proceed to Vercel Hobby deployment.
