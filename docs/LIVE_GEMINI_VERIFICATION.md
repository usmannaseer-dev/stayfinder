# StayFinder — Live Gemini API & Atlas Verification Report

> **Verified Date:** 2026-12-24  
> **Verification Command:** `pnpm verify:live` ([apps/api/src/ai/evals/liveVerify.ts](../apps/api/src/ai/evals/liveVerify.ts)) + live production Vercel Hobby verification  
> **Policy:** Mock responses are **never** counted as live Gemini integration. All rows below reflect real live API and database executions.

---

## 1. Live Integration Verification Matrix

| Check | Status | Actual Measured Evidence |
|---|---|---|
| **Live Gemini generation** | **PASS** | `pnpm verify:live` called real Gemini API (`model=gemini-3.5-flash-lite`, free-tier project `stayfinder-free`, no billing linked) -> `HTTP 200`, `responseLength=71`, `tokens=21/28`. Verified live on Vercel Hobby production for StayFinder AI Concierge, Search Concierge, RAG Help Assistant, and Listing Writer (`provider="gemini"`, `model="gemini-3.5-flash-lite"`, `degradedMode=false`). |
| **Live Gemini embeddings** | **PASS** | `pnpm verify:live` called real `gemini-embedding-001` (`outputDimensionality=768`) -> `dims=768/768`, `L2Norm=1.0000`. All 50 Pakistan demo listings and all 18 expanded RAG knowledge chunks (8 documents) embedded and persisted in Atlas M0. |
| **MongoDB Atlas M0 connection** | **PASS** | Connected to dedicated Atlas M0 cluster (`stayfinder-cluster`, AWS `ap-southeast-1`, DB `stayfinder`, least-privilege `stayfinder_app` user): `ping=true`, 50 seed listings, 8 standard indexes on `listings`, live ACID transaction concurrency check passed (`fulfilled=1`, `rejected=1`). |
| **Atlas vector retrieval** | **PASS** | Both Atlas M0 Vector Search indexes (`listing_vector` on `stayfinder.listings`, `knowledge_vector` on `stayfinder.knowledgechunks`, 2 of 3 free M0 slots, Bring Your Own Embeddings) verified `status="READY"`, `queryable=true`. `pnpm verify:live` with `ATLAS_VECTOR_SEARCH_ENABLED=true` retrieved `4` chunks via real `$vectorSearch` + hybrid reranking (`top=booking-policy#001`). |
| **RAG grounded responses (live)** | **PASS** | Live `help_assistant` returned grounded policy answer with citation `booking-policy#001`; live `search_concierge` returned `6` verified approved Lahore stays; live floating **StayFinder AI Concierge** (`concierge`) returned grounded cancellation policy with real citation `cancellation-policy#000` (`provider="gemini"`). |
| **Quota / error handling** | **PASS** | Live invalid-key probe rejected safely (`PROVIDER_UNAVAILABLE`) with zero key leakage; unit tests verified `403`, `429` (0 retries + immediate failover), total outage deterministic degradation, and `AIza*` / `AQ.*` redaction. |
| **Deterministic mocked AI/RAG evals (CI)** | **PASS (Mock CI Suite)** | `22 / 22` deterministic Vitest evals + `9 / 9` integration tests (including 25 suggested questions, anonymous/authenticated Concierge isolation, admin-only `/ai/diagnostics`) passing with `NODE_ENV=test` isolated from `.env`. |

---

## 2. Live Production Agent Telemetry (Vercel Hobby -> Gemini API -> Atlas M0)

Verified from actual `AgentRun` documents recorded during live verification against `https://stayfinder-web-sepia.vercel.app`:

| Agent | Provider | Model | Tools Invoked | Outcome | Degraded Mode | Latency |
|---|---|---|---|---|---|---|
| `search_concierge` | `gemini` | `gemini-3.5-flash-lite` | `searchListings` | `success` | `false` | `5311 ms` |
| `help_assistant` | `gemini` | `gemini-3.5-flash-lite` | `retrieveKnowledge` | `success` | `false` | `1142 ms` |
| `listing_writer` | `gemini` | `gemini-3.5-flash-lite` | `none` | `success` | `false` | `6252 ms` |

---

## 3. Free-Tier Model Discovery Note

During live verification, Google's Gemini API returned `HTTP 404` for `gemini-2.5-flash` and `gemini-2.5-flash-lite` (deprecated for new projects) and explicitly recommended `gemini-3.5-flash-lite`. StayFinder's `.env.example`, runtime defaults (`apps/api/src/config/env.ts`), and Vercel production config were updated to `gemini-3.5-flash-lite` (verified `HTTP 200` on free tier) alongside `gemini-embedding-001` (`768` dims).
