# StayFinder — Architecture and Free-Tier Decisions

This document records the initial technical decisions. Re-check official provider terms and limits before implementation and before deployment.

## Product reference: Airbnb

**Confirmed reference:** https://www.airbnb.com/

Use Airbnb to audit the guest discovery/search experience, category navigation, listing cards, listing details, booking journey, account flows and host entry points where publicly observable. Build StayFinder with its own name, visual identity, page composition, copy and licensed media. Do not copy Airbnb trademarks, logos, photography, proprietary copy or pixel-perfect layouts. The initial portfolio scope is stays/properties; do not expand into hotels, experiences or services without explicit approval.

## Decision 1: MongoDB Atlas Vector Search before a separate vector database

**Choice:** Use MongoDB Atlas for application records and the first RAG/vector-search implementation.

**Reason:** One database reduces service count, account setup and operational complexity. Atlas Free supports Vector Search, but has a maximum of three Search/Vector indexes. The initial design needs two: listing vectors and knowledge vectors.

**Trade-off:** Shared cluster resources are limited. Monitor storage, query performance and index usage. Keep a vector-store interface so Qdrant can be added later if required.

## Decision 2: MapLibre + OpenFreeMap

**Choice:** Use MapLibre GL JS with OpenFreeMap public styles.

**Reason:** OpenFreeMap offers a no-key public map service and works with vector-map clients such as MapLibre.

**Important:** Do not configure Leaflet as if it consumes MapLibre vector styles. If Leaflet is selected later, use a compatible raster tile source. Respect attribution and provider terms. Public services are best-effort and may change.

## Decision 3: Nominatim only for controlled server-side geocoding

Do not use the public Nominatim endpoint for autocomplete. Cache requests, throttle them, identify the application appropriately, respect the published usage policy and make geocoding failure non-fatal.

## Decision 4: Optional Cloudinary

Use local, licensed demo images first. Keep image storage behind an adapter. Cloudinary advertises a Free plan without a credit card and with monthly credits, but verify current limits and usage before enabling. The application must remain functional if Cloudinary is disabled or its quota is exhausted.

## Decision 5: LLM provider abstraction

Start with Gemini API only if the account has an available free quota for the selected model. Groq and OpenRouter may be configured as optional free fallbacks after checking current model availability, tool-calling compatibility, rate limits and data terms.

No provider fallback may incur a paid charge. If all configured free quotas are exhausted, disable AI temporarily and keep normal search and application functionality available.

## Decision 6: Embedding model and dimensions

Use a configurable embedding adapter. If `gemini-embedding-001` is available in the free tier, it is a candidate. Choose one vector dimension and use it consistently in the relevant index. Record model name, version and dimensions with indexed data. Changing the model or dimensions requires re-embedding and index maintenance.

## Decision 7: Serverless API deployment

Deploy Next.js and Express as separate Vercel projects from the same monorepo only after validating:
- Express Node function adapter.
- Same-origin rewrite and cookie behavior.
- Function duration and proxy timeout.
- AI streaming and request limits.
- MongoDB connection reuse.
- Background processing limitations.

Do not assume Vercel serverless functions provide a persistent Express server, WebSockets or an always-running worker. Agent workflows must be bounded and request-driven. If a required feature cannot fit free serverless constraints, redesign or defer it rather than adding paid infrastructure.

## Decision 8: Booking concurrency

A check-then-insert availability flow is vulnerable to race conditions. Use a transaction with a per-listing write-conflict/serialization strategy, define which booking statuses block dates, and test concurrent overlapping requests and confirmations. Verify transaction behavior on the selected Atlas tier.

## Decision 9: AI permissions

LLMs never own application permissions. The server derives user identity and role from the verified session. Tools call application services and perform independent authorization checks. Read-only tools are preferred. Writes require explicit user confirmation; consequential admin actions require human approval.

## Decision 10: Portfolio evidence

The AI Lab must demonstrate real application workflows. Never fabricate agent traces, usage, retrieval citations, evaluation scores or performance results. Record actual test conditions and limitations.

## Decision 11: Strict project isolation from `gemini-ai-platform`

**Choice:** StayFinder is 100% isolated from `gemini-ai-platform` across source control, Vercel deployments, MongoDB Atlas data, AI Studio project quotas, and environment secrets.

**Verified Mechanism:** MongoDB Atlas allows 1 M0 Free cluster per Atlas Project and up to 250 Atlas Projects per account. StayFinder uses its own dedicated Atlas Project, M0 cluster, `stayfinder` database, least-privilege DB user, standalone GitHub repository, dedicated Vercel projects (`stayfinder-web` and `stayfinder-api`), and dedicated Google AI Studio project — all at \$0.

## Decision 12: Confirmed-only booking date blocking

**Choice:** Only `confirmed` bookings block listing calendar dates.

**Reason:** Because StayFinder processes zero payments, blocking dates on unconfirmed `requested` bookings would allow free calendar-griefing DoS and would require a background expiration daemon incompatible with free Vercel Hobby serverless limits. `POST /bookings` still rejects overlap with already-confirmed bookings (`409`), and `POST /bookings/:id/confirm` runs inside an ACID transaction with a per-listing `bookingVersion` increment lock that atomically auto-declines competing overlapping `requested` bookings.

## Decision 13: Password hashing and Express 5 compatibility

**Choice:** Use pure-JS `bcryptjs` (cost 12, `8–72` UTF-8 byte Zod guard) behind a `PasswordHasher` interface, and use a custom Express 5-safe NoSQL sanitizer instead of legacy `express-mongo-sanitize`.

**Reason:** Native `argon2` binaries introduce cross-OS ABI risks between Windows local development and Vercel Linux serverless runtimes. Express 5 defines `req.query` as a read-only getter, which breaks legacy `express-mongo-sanitize`.

## Decision 14: Proxy-safe host-only cookies and AI endpoint authentication

**Choice:** Auth cookies (`sf_access` 15m, `sf_refresh` 7d) omit the `Domain=` attribute (host-only) and auth responses emit `Cache-Control: private, no-cache, no-store, max-age=0` so Vercel Edge never caches `Set-Cookie`. All `/api/v1/ai/*` execution endpoints require authentication (`user | admin`; `/ai/moderate` requires `admin`) and default to non-streaming JSON for deterministic post-generation citation/grounding checks.

## Decision 15: Authenticated password change vs. deferred email reset

**Choice:** Implement `POST /api/v1/auth/change-password` for authenticated users (revoking other refresh token families). Defer unauthenticated email password reset to avoid introducing a card-requiring or deliverability-fragile third-party email service under the \$0 runtime budget; document the `PasswordResetToken` extension boundary.

## Decision 16: Active 2026 free-tier Gemini models & PII redaction

**Choice:** Keep `LLM_MODEL` environment-configurable (targeting active 2026 Gemini Flash models rather than retired `gemini-2.5-flash`) with `gemini-embedding-001` at 768 dimensions. Enforce mandatory pre-egress `redactPii()` on every LLM and embedding call because Google AI Studio free-tier inputs may be reviewed to improve products.
