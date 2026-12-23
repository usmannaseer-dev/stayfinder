# StayFinder — Product Requirements Document (PRD)

> **Status:** Approved Baseline (Autonomous Build)  
> **Product:** StayFinder — Pakistan Property & Stay Discovery and Booking Marketplace  
> **Currency:** `PKR` (integer Pakistani Rupees)  
> **Runtime Budget:** \$0 (Free-tier only; no credit card, no paid fallback)

---

## 1. Functional Requirements

### FR-1: Public Discovery, Search, Filters & Map
- Browse approved stays across Pakistan with `12` listings per page default (configurable up to `50`).
- Filter by `q` (keyword), `city`, `type` (`apartment | house | villa | guesthouse | cabin | studio | room | farmhouse`), `minPrice`, `maxPrice`, `guests`, `bedrooms`, `amenities`, availability dates (`checkIn`, `checkOut`), and map bounding box (`bbox=swLng,swLat,neLng,neLat`).
- Sort by `newest`, `price_asc`, `price_desc`, `rating_desc`.
- Interactive MapLibre GL JS map consuming OpenFreeMap styles with mandatory OpenFreeMap/OpenStreetMap attribution and WebGL fallback.

### FR-2: 50 Idempotent Seed Demo Listings
- Seed exactly `50` clearly marked demo listings (`isSeed: true`, `seedKey: 'seed-stay-01'..'seed-stay-50'`) distributed across Lahore, Islamabad, Karachi, Hunza, Murree, Skardu, Swat, Multan, and Rawalpindi.
- Local licensed demo photography stored under `apps/web/public/images/listings/` behind a `StorageProvider` abstraction.
- Zero fabricated reviews (`ratingAvg: 0`, `ratingCount: 0`), zero fake verified badges, zero fake bookings.
- Re-running the seeder updates only seed-owned records and never deletes or modifies user-created listings.

### FR-3: Authentication, Sessions & Account Management
- Register (`POST /api/v1/auth/register`), Login (`POST /api/v1/auth/login`), Refresh (`POST /api/v1/auth/refresh`), Logout (`POST /api/v1/auth/logout`), Current User (`GET /api/v1/auth/me`), Profile Update (`PATCH /api/v1/auth/me`), Authenticated Password Change (`POST /api/v1/auth/change-password`).
- Unauthenticated email password reset is deferred (documented extension point).
- Passwords hashed with `bcryptjs` (cost 12, `8–72` byte guard).
- Short-lived Access JWT (`15m`) + rotating opaque 256-bit Refresh Token (`7d`, SHA-256 hash stored server-side with family reuse revocation) delivered via host-only `httpOnly`, `SameSite=Lax`, `Secure` (prod) cookies.

### FR-4: Booking Requests & Concurrency Safety (No Payments)
- Authenticated users may request a stay on any `approved` listing they do not own (`POST /api/v1/bookings` with `Idempotency-Key`).
- **Date-Blocking Policy:** Only `confirmed` bookings block calendar dates. Requests overlapping an already-confirmed booking are rejected (`409`).
- **Host Decision:** Host or admin confirms (`POST /api/v1/bookings/:id/confirm`) or declines (`POST /api/v1/bookings/:id/decline`). Confirmation executes inside a MongoDB ACID transaction using a per-listing `bookingVersion` increment lock, verifies no overlapping `confirmed` booking exists, promotes the booking to `confirmed`, and atomically auto-declines competing overlapping `requested` bookings.
- Guest or admin may cancel (`POST /api/v1/bookings/:id/cancel`) before check-in; host or admin may mark past confirmed stays `completed`.

### FR-5: Reviews & Favorites
- Reviews: Authenticated users may submit at most **1 review per listing** (`unique { user, listing }`), strictly gated to users with a past confirmed or completed booking on that listing. Creating or deleting a review atomically recalculates `ratingAvg` and `ratingCount`.
- Favorites: Authenticated users may toggle favorites (`unique { user, listing }`) on approved listings.

### FR-6: Host Listing Management & Geocoding
- Authenticated users create listings (`status: 'pending'`), edit allowlisted fields on their own listings, and soft-archive listings (`status: 'archived'`).
- Server-side `POST /api/v1/geocode` queries Nominatim with persistent `GeocodeCache`, global 1 req/sec throttle, custom `User-Agent`, and non-fatal Pakistani city centroid fallback (no autocomplete).

### FR-7: Admin Moderation & Governance
- Admin-only routes (`403` for normal users): platform statistics, user directory & block/unblock (revoking active tokens, blocking self-block), listing moderation queue (Approve/Reject with mandatory reason), bookings oversight, and immutable `AuditLog` feed.

### FR-8: AI Agents, RAG & AI Lab
- All `/api/v1/ai/*` execution endpoints require authentication (`user | admin`; `/ai/moderate` requires `admin`).
- Four bounded LangGraph.js agents (`<=5` steps, session-derived auth, Zod-validated service tools, PII redaction, MongoDB daily budgets, non-streaming JSON default):
  1. **Search Concierge** — natural-language search over real approved listings + deterministic DB fallback.
  2. **Help Assistant (RAG)** — answers StayFinder policy/how-to questions from 7 approved Markdown knowledge files via `knowledge_vector` with role pre-filtering, verifiable chunk citations, and "I don't know" refusal.
  3. **Listing Writer** — generates editable host draft strictly from provided facts with deterministic `fact_audit` preventing invented amenities or unverified badges.
  4. **Moderation Assistant** — admin-only advisory risk & similarity (`listing_vector`) check; never auto-rejects.
- **AI Lab (`/ai-lab`)** showcases all four agents with real non-fabricated tool-call traces, active provider/model badge, viewer-scoped quota status, and graceful degraded-mode UX.

---

## 2. Non-Functional Requirements

- **Security:** Origin/Referer CSRF defense, Helmet + MapLibre-compatible CSP, Express 5-safe NoSQL sanitization, Zod strict allowlists, MongoDB TTL atomic rate limiting on high-risk routes, zero `NEXT_PUBLIC_*` secrets.
- **Performance:** Lazy-loaded MapLibre and AI Lab widgets, slim list projections, `.lean()` reads, `loading.tsx` skeletons, cached Mongoose connection across serverless invocations.
- **Accessibility:** WCAG 2.1 AA contrast (`>=4.5:1`), keyboard navigation, focus indicators, semantic landmarks, `prefers-reduced-motion` support.
- **Isolation:** Zero shared repositories, Vercel projects, MongoDB databases, or secrets with `gemini-ai-platform`.
