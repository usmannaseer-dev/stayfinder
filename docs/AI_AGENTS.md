# StayFinder — AI Agents, LLM Providers & RAG Pipeline

## 1. Four Specialized LangGraph.js Agents (Bounded `<= 5` Steps)
| Agent | Auth | Tools | Safety & Fallback |
|---|---|---|---|
| **Search Concierge** | `user \| admin` | `searchListings` (approved DB records) | Read-only; strips hallucinated IDs; degrades to deterministic DB filter search on 429/outage |
| **Help Assistant (RAG)** | `user \| admin` | `retrieveKnowledge` (role pre-filtered) | Verifies every cited `chunkId`; declines unknown queries; degrades to keyword policy excerpts |
| **Listing Writer** | `user \| admin` | None | Deterministic `fact_audit` blocks invented amenities/Superhost claims; scrubs PII; user saves manually |
| **Moderation Assistant** | **`admin` only** | `getListing`, `findSimilar` | Advisory JSON + `AuditLog`; never mutates listing status; heuristic fallback on outage |

## 2. LLM Providers (`docs/LLM_PROVIDERS.md` Summary)
- **Primary:** Gemini API free tier (`LLM_PROVIDER=gemini`, `LLM_MODEL` env-configurable to active Flash model, e.g. `gemini-3.8-flash` — avoids retired `gemini-2.5-flash`). Mandatory `redactPii()` before egress.
- **Opt-In Free Fallbacks:** `groq` (3,500-token input cap for 8k TPM limit) and `openrouter` (startup validator rejects any model missing `:free` suffix).
- **Offline/CI Mock:** `LLM_PROVIDER=mock`, `EMBEDDING_PROVIDER=mock` (clearly labeled `mock`, zero external API calls).
- **Budgets & Failover:** MongoDB atomic daily per-user (`25/day`, admin `60/day`) and global provider caps; 0 retries on `429` (immediate failover or deterministic degradation). Never silently upgrades to a paid provider.

## 3. RAG Pipeline (`docs/RAG_PIPELINE.md` Summary)
- 7 approved Markdown knowledge documents (6 public + 1 `admin`-only `admin-moderation-sop` for verified cross-role isolation).
- Deterministic chunking (`800` chars, `120` overlap, SHA-256 `contentHash` incremental upsert).
- `gemini-embedding-001` @ `768` dimensions (L2-normalized) stored with model/version/dimension metadata.
- `VectorStore` interface backed by `AtlasVectorStore` (`listing_vector` and `knowledge_vector`, 2 of 3 Atlas M0 slots; local cosine fallback when `ATLAS_VECTOR_SEARCH_ENABLED=false`).
