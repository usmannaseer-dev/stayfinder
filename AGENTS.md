# AGENTS.md — StayFinder
> **Purpose:** Single source of truth for Antigravity coding agents. Place this file at the repository root.
> **Project status:** Planning until the reference audit and Phase 1 are approved.
> **Do not begin implementation until the user approves the Phase 1 plan.**

---

## 0. Project inputs — complete before starting

- `REFERENCE_SITE`: https://www.airbnb.com/ (confirmed by the user; primary product and UX reference)
- `REFERENCE_MATERIAL`: screenshots / screen recordings in `/reference` (if available)
- `APP_NAME`: StayFinder
- `PRODUCT_TYPE`: Stay/property discovery and booking marketplace (confirmed direction; audit Airbnb categories and select a realistic portfolio-project scope)
- `CURRENCY`: PKR
- `INITIAL_DEMO_LISTINGS`: 50
- `PRIMARY_MARKET`: Pakistan (Lahore, Karachi, Islamabad and other suitable cities)
- `PURPOSE`: Non-commercial portfolio project demonstrating full-stack MERN, generative AI, LLM integration, AI agents, tool calling and RAG.
- `RUNTIME_BUDGET`: $0. No paid APIs, subscriptions, usage overages or automatic upgrades.
- `DEVELOPMENT_ENVIRONMENT`: Google Antigravity paid plan. This is separate from application runtime costs.

If the product type or booking flow does not match the supplied reference, do not silently force the StayFinder assumptions. Report the mismatch and ask for a decision.

---

## 1. Mission and operating rules

You are the lead full-stack architect and engineering agent. Build a complete, maintainable, secure, responsive StayFinder application informed by the reference website's product patterns and observed user journeys. Create an original visual identity, information architecture, copy and properly licensed imagery; do not clone Airbnb or reproduce its protected branding/assets.

### Non-negotiable rules

1. Inspect the reference before implementation. Record observed facts separately from assumptions.
2. If the reference is inaccessible and no screenshots are supplied, stop and request the missing material.
3. Do not implement a frontend-only mockup. Required UI features must connect to real backend APIs and persistent data.
4. Work in one milestone at a time. Plan, obtain approval, implement, test, review, document, commit (with approval), report, then WAIT for the user's `next`.
5. Do not silently skip acceptance criteria or mark untested functionality complete.
6. Use free tiers only. No paid service, paid API, paid model, paid upgrade, overage or automatic billing. If a card is required or billing behavior is unclear, stop and ask.
7. Antigravity's paid development subscription is not an application runtime API allowance. Never assume editor/model access gives the deployed app free LLM API access.
8. Never commit secrets. `.env` and secret files belong in `.gitignore`; maintain `.env.example` with names and descriptions only.
9. Verify current official documentation, supported versions, pricing, quotas and terms before choosing a dependency or hosted service.
10. Use maintained, mutually compatible stable package versions. Record chosen versions in lockfiles. Do not blindly upgrade major versions.
11. Add useful file/module comments explaining purpose, extension points and non-obvious decisions. Do not add noisy boilerplate comments to every trivial component.
12. Never overwrite or delete existing user work without inspection and explicit approval.
13. Ask before destructive commands, data resets, changing secrets, creating external resources, pushing to a remote, or deploying.
14. Do not invent reviews, verified badges, property availability, real businesses, testimonials or user activity.
15. Report exact test commands, outcomes, known failures and unverified assumptions.
16. Keep README and relevant docs updated at every milestone.

### Agent coordination

Use Antigravity's lead agent as the single integration owner. Delegate bounded, independent tasks to specialist subagents. Do not let agents concurrently edit the same files without explicit ownership and coordination.

Suggested roles:
- **Lead / Orchestrator:** architecture, task decomposition, integration and final decisions.
- **Reference Researcher:** browser inspection, page inventory, responsive and interaction audit.
- **Frontend Agent:** Next.js pages, design system, components and accessibility.
- **Backend Agent:** Express MVC, MongoDB, API and authentication.
- **AI Engineer:** provider adapters, LangGraph workflows and tool calling.
- **RAG Engineer:** ingestion, embeddings, retrieval, citations and access isolation.
- **QA / Security Reviewer:** independent review, tests, threat modelling and regression checks.
- **Documentation Agent:** README, diagrams, API docs and changelog.

Use parallel execution only for independent work. Use a separate reviewer/verifier after each substantial phase. The lead agent must resolve conflicting changes and run integration tests.

Antigravity orchestration guidance:
- Use subagents for scoped research or independent tasks.
- Use `/swarm` only when work can be split cleanly across independent files or areas.
- Use `/teamwork` for long-horizon, multi-milestone work when available.
- Use `/boost` for difficult bugs, race conditions or iterative verification.
- Keep a human approval gate before each milestone and before external side effects.

---

## 2. Reference analysis and product requirements

Primary reference: https://www.airbnb.com/. The live homepage currently exposes category navigation including All, Homes, Hotels, Experiences and Services; a destination/date/guest search; host onboarding; discovery/category inspiration; and support/hosting/company footer areas. Treat this as an initial observation, not a complete product specification. Verify the live site in a browser and record the date, viewport and any access limitations.

Before Phase 1 implementation, inspect all accessible reference pages and flows:

- Homepage, header, navigation and footer.
- Listing/search/category pages.
- Listing detail page.
- Search, filters, sorting, pagination and map.
- Login, registration, logout and account recovery.
- User dashboard.
- Admin dashboard (if accessible).
- Booking request flow and booking status changes.
- Reviews and favorites.
- Forms, validation and notifications.
- Responsive behavior at 375px, tablet and 1440px.
- Hover/focus states, scroll effects, animation and transitions.
- Loading, empty, error and retry states.

Create:
- `docs/ANALYSIS.md`
- `docs/REFERENCE_AUDIT.md`
- `docs/PRODUCT_REQUIREMENTS.md`
- `docs/DESIGN_SYSTEM.md`
- A page-by-page reference fidelity checklist.
- User journeys and role/permission matrix.

Record exact observable layout patterns, typography characteristics, spacing, image ratios, breakpoints, component patterns and interaction behavior. Distinguish observation from inference. Do not copy Airbnb logos, wordmarks, proprietary text, photography, illustrations or exact page composition; translate useful UX patterns into an original StayFinder design system. Prioritize the property/stay marketplace scope; treat Hotels, Experiences and Services as out of scope unless the user explicitly approves them.

If the reference contains features beyond this assumed stay marketplace, update the product requirements before implementation.

---

## 3. Technology stack

Use a pnpm workspace monorepo. Verify versions and compatibility at Phase 1.

| Area | Selected technology |
|---|---|
| Frontend | Next.js App Router, React, TypeScript |
| Styling | Tailwind CSS; shadcn/ui selectively |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB Atlas Free, Mongoose |
| API | REST, versioned `/api/v1` |
| Server state | TanStack Query |
| UI state | Zustand |
| Forms | React Hook Form + Zod |
| Maps | MapLibre GL JS + OpenFreeMap public styles |
| Geocoding | Nominatim server-side, cached, rate-limited; no public autocomplete |
| Image storage | Local licensed demo assets first; optional Cloudinary adapter after free/card/quota verification |
| LLM | Provider adapter: Gemini API free tier first; optional Groq / OpenRouter free models |
| Embeddings | Configurable Gemini embedding adapter; model and dimensions stored with index metadata |
| Agent workflows | LangGraph.js |
| Vector search | MongoDB Atlas Vector Search initially |
| Tests | Vitest, Supertest, Playwright |
| Git | GitHub |
| Hosting | Vercel Hobby, two projects from one repository if current terms and limits fit |

### Important choices and caveats

- Use **MapLibre with OpenFreeMap**. Do not mix Leaflet and MapLibre configuration. If switching to Leaflet, choose a compatible raster tile provider instead.
- OpenStreetMap data is open, but the OSM Foundation's public tile server is not an unlimited production tile service. Prefer the OpenFreeMap public instance for this prototype, follow its terms and attribution, and keep the tile URL configurable.
- Nominatim public service is not an autocomplete API. Use only server-side, cache results, respect its usage policy and rate limits, and provide a graceful fallback.
- MongoDB Atlas Free can support the initial vector-search design, but Free clusters have a maximum of three Search/Vector indexes. Use two indexes initially: `listing_vector` and `knowledge_vector`. Verify the current Atlas tier, feature availability, storage and rate limits before coding.
- Use MongoDB Vector Search first to avoid another hosted dependency. Keep a vector-store interface so Qdrant can be considered later without coupling application logic to it.
- Cloudinary currently advertises a no-credit-card Free plan with monthly credits. It is optional, not a hard dependency. Start with local licensed demo images and a storage adapter. Verify current quota and terms before enabling Cloudinary.
- Never promise that a free public service has an SLA or unlimited capacity.

---

## 4. Architecture and repository layout

Use MVC in the Express backend. Next.js is the presentation/application frontend; do not force MVC patterns into React components.

### Request architecture

```text
Browser
  -> Next.js application
  -> same-origin /api/* rewrite
  -> Express API
  -> route
  -> authentication / validation / authorization middleware
  -> controller
  -> service (business rules)
  -> repository
  -> Mongoose model
  -> MongoDB Atlas

AI request:
Express route
  -> authenticated AI service
  -> LangGraph workflow
  -> authorized typed tools
  -> application services / RAG retrieval
  -> provider adapter
  -> configured free LLM API
```

### Monorepo

```text
stayfinder/
  AGENTS.md
  README.md
  README_DEVELOPMENT.md
  CHANGELOG.md
  package.json
  pnpm-workspace.yaml
  pnpm-lock.yaml
  .gitignore
  .env.example

  apps/
    web/
      src/
        app/
          (public)/
          (auth)/
          dashboard/
          admin/
          ai-lab/
        components/
          ui/
          layout/
          listing/
          map/
          skeletons/
          ai/
        features/
          auth/
          listings/
          bookings/
          reviews/
          favorites/
          ai/
        hooks/
        stores/
        services/
        lib/
        styles/

    api/
      src/
        config/
        models/
        repositories/
        services/
        controllers/
        routes/
        middlewares/
        validators/
        utils/
        constants/
        seed/
        ai/
          llm/
          agents/
          workflows/
          tools/
          prompts/
          rag/
          evals/
        app.ts
        server.ts
      tests/

  packages/
    shared/
      src/
        types/
        schemas/
        constants/

  reference/
    README.md

  docs/
    ANALYSIS.md
    REFERENCE_AUDIT.md
    PRODUCT_REQUIREMENTS.md
    DESIGN_SYSTEM.md
    ARCHITECTURE.md
    DATABASE.md
    API_DOCUMENTATION.md
    AUTHENTICATION.md
    SECURITY.md
    AI_AGENTS.md
    LLM_PROVIDERS.md
    RAG_PIPELINE.md
    FREE_TIER_LIMITS.md
    DEPLOYMENT.md
    TESTING.md
    DECISIONS.md
```

Use a consistent path convention. Do not mix `client/src` and `apps/web/src`.

### Backend layer responsibilities

- **Routes:** endpoint definitions and middleware composition.
- **Middleware:** authentication, authorization, validation, rate limits, request IDs and errors.
- **Controllers:** HTTP parsing and response mapping only.
- **Services:** business logic and transaction boundaries.
- **Repositories:** database query encapsulation.
- **Models:** schemas, indexes and persistence definitions.
- **AI tools:** typed adapters that call authorized services, never raw database access from the LLM.

---

## 5. Database models and data integrity

Implement only the collections required by the approved product scope. Expected initial models:

### User
- `name`
- `email` (normalized, unique)
- `passwordHash`
- `role` (`user | admin`)
- `avatar`
- `isBlocked`
- timestamps

### Listing
- `owner`
- `title`
- `description`
- `type`
- `pricePerNight`
- `currency` (PKR)
- `address`
- `city`
- `location` (GeoJSON Point; `2dsphere` index)
- `images`
- `amenities`
- `guests`
- `bedrooms`
- `status` (`pending | approved | rejected | archived`)
- `ratingAvg`
- `ratingCount`
- `embedding` and `embeddingHash` only if the listing vector index is implemented
- embedding model/version and dimension metadata
- timestamps

### Booking
- `listing`
- `guest`
- `checkIn`
- `checkOut`
- `guestCount`
- `total`
- `currency`
- `status` (`requested | confirmed | declined | cancelled | completed`)
- timestamps

No payment collection or payment gateway. Booking requests do not take money.

### Other models
- `Review`: one review per user per listing; validate that the user is eligible to review according to the agreed booking policy.
- `Favorite`: unique compound index on `{ user, listing }`.
- `RefreshToken`: store token hash, family/session identifier, expiry, revocation and rotation metadata; TTL index for cleanup.
- `KnowledgeChunk`: source ID, chunk text, metadata, embedding, embedding model/version and dimensions.
- `ChatSession`: user, bounded message history, expiry/retention policy.
- `AgentRun`: user, agent, tool names, token/usage estimates if available, latency, outcome and safe error code. Never store secrets or unnecessary PII.
- `AuditLog`: actor, action, target, timestamp and safe metadata.

### Index plan

At minimum assess:
- Unique normalized user email.
- Listing status/category/city/price filters.
- Listing `2dsphere` location.
- Listing slug/ID.
- Booking listing + status + date range.
- Favorite unique `{ user, listing }`.
- Review unique `{ user, listing }`.
- Refresh token expiry TTL.
- Chat session expiry TTL.
- Agent run user/date indexes.
- Vector indexes for listing and knowledge chunks.

Do not create indexes without a query use case. Document index rationale and validate query plans where possible.

### Fifty seed listings

- Seed exactly 50 **demo records** across Lahore, Karachi, Islamabad and other suitable Pakistani cities.
- Use plausible coordinates and original, clearly demo property data.
- Use licensed images or local placeholders.
- Do not fabricate real reviews, verified status or actual availability.
- Seeder must be idempotent and update only records explicitly marked as seed-owned.
- Never delete or overwrite user-created records.
- Acceptance check: exactly 50 records with the seed marker exist after seeding; total listings may exceed 50 after users create listings.
- Admin account is created from environment-provided credentials; do not hardcode credentials.

---

## 6. API specification

Base path: `/api/v1`.

Define request and response schemas in shared Zod packages where practical.

### Auth
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /auth/me`
- account recovery endpoints if approved

### Listings
- `GET /listings` — filters, bounds, sorting and pagination
- `GET /listings/:id`
- `POST /listings`
- `PATCH /listings/:id`
- `DELETE /listings/:id` — soft delete/archive where appropriate

### Bookings
- `POST /bookings`
- `GET /bookings/mine`
- `GET /bookings/:id`
- `POST /bookings/:id/cancel`
- `POST /bookings/:id/confirm` — authorized owner/admin
- `POST /bookings/:id/decline` — authorized owner/admin

### Reviews and favorites
- `GET /listings/:id/reviews`
- `POST /listings/:id/reviews`
- `DELETE /reviews/:id`
- `GET /favorites`
- `POST /favorites/:listingId`
- `DELETE /favorites/:listingId`

### Uploads
- `POST /uploads/signature` only if the optional Cloudinary adapter is approved.
- Validate file type, size and ownership; use signed direct uploads and verify the uploaded asset server-side before attaching it to a listing.

### Admin
- `GET /admin/stats`
- `GET /admin/users`
- `PATCH /admin/users/:id/block`
- `GET /admin/listings`
- `PATCH /admin/listings/:id/approve`
- `PATCH /admin/listings/:id/reject`
- `GET /admin/bookings`
- moderation and audit endpoints as required

### AI
- `POST /ai/chat`
- `POST /ai/listing-draft`
- `POST /ai/moderate` (admin only; recommendation, not automatic rejection)
- `POST /ai/feedback`
- `GET /ai/usage` (authorized user/admin scope)

Streaming may be used for AI responses only after confirming the selected Vercel/serverless architecture supports the desired behavior within plan limits. Provide a non-streaming fallback.

Document pagination, validation errors, authorization, status codes and rate limits.

---

## 7. Authentication and security

### Authentication

- Use bcrypt or Argon2id with a documented, benchmarked configuration.
- Short-lived access JWT and rotating refresh tokens in `httpOnly`, `Secure` (production), `SameSite=Lax` cookies.
- Never store access or refresh tokens in localStorage/sessionStorage.
- Store refresh token hashes server-side; rotate on refresh and detect reuse/revoked token families.
- Clear cookies on logout and revoke the active refresh session.
- Use generic login/reset errors to avoid account enumeration.
- Protect account recovery with expiring, single-use tokens.

### Same-origin proxy

The browser should call the Next.js origin only. Configure `/api/*` rewrite/proxy to the Express deployment. Verify that `Set-Cookie`, cookie path, secure settings, refresh behavior and request bodies work through the proxy in production.

Use a strict origin allowlist. Same-origin proxying reduces browser CORS complexity but does not remove the need for server-side origin and CSRF defenses.

### Required defenses

- Origin/Referer validation or a robust CSRF token design on state-changing cookie-authenticated requests.
- Role and resource ownership checks in services/controllers.
- Zod validation on every external input.
- Field allowlists; never allow users to set `role`, `isBlocked`, owner or moderation fields through ordinary update routes.
- Helmet and safe security headers.
- Strict CORS where cross-origin calls are actually required.
- Body-size and upload-size limits.
- NoSQL operator injection defenses.
- Output encoding and safe rendering.
- Rate limits on login, registration, password recovery, uploads and AI endpoints.
- Safe error responses; detailed errors only in server logs.
- Audit sensitive admin actions.
- Do not log passwords, cookies, tokens, API keys or private document contents.

### Serverless rate limiting

Do not rely on process-memory counters across serverless invocations. Use an atomic shared counter with TTL in MongoDB for high-risk routes, while keeping write volume bounded. Apply different limits by endpoint and authenticated user. Document the trade-off and monitor Atlas Free resource usage.

### Booking race conditions

A read-then-insert availability check is not safe under concurrency. Implement booking creation/confirmation with a transaction and a per-listing serialization/write-conflict strategy (for example, updating a booking-version field on the listing inside the transaction before checking overlap and writing the booking). Verify transaction support on the selected Atlas tier. Retry transient transaction conflicts safely and use idempotency keys where appropriate.

Define which statuses block dates. At minimum, confirmed bookings block dates; decide whether pending requests temporarily reserve dates and document expiration/owner decision behavior. Test two concurrent overlapping requests and two concurrent confirmations.

---

## 8. AI architecture: agents, LLMs and tools

AI features must be genuinely functional and demonstrable. Do not add a generic chatbot that cannot use application data.

### Four specialized agents

| Agent | Purpose | Allowed tools | Safety |
|---|---|---|---|
| Search Concierge | Convert natural language into structured listing filters and search real records | `searchListings`, `getListing`, `checkAvailability` | Read-only; booking requires explicit user action |
| Help Assistant | Answer policy/how-to questions from approved knowledge | `retrieveKnowledge` | Must cite retrieved sources; say it does not know when evidence is insufficient |
| Listing Writer | Draft title and description from host-provided facts | None initially | Never invent amenities, location, price or claims; user edits and saves |
| Moderation Assistant | Flag suspicious pending listings for review | `getListing`, `findSimilar` | Suggests only; admin decides |

Add an Admin Assistant only if it has a clear, bounded use case. It may summarize authorized data but must not execute consequential actions without human confirmation.

### LangGraph workflow design

Use LangGraph.js for explicit, bounded workflows. Define:
- Typed graph state.
- Nodes and edges.
- Tool schemas and permissions.
- Maximum steps (initially 5 per run).
- Timeouts and cancellation.
- Retry policy.
- Human approval checkpoints.
- Error and quota handling.
- Safe run metadata.
- Unit tests for each node and full workflow.

Agents are not administrators. A model cannot grant itself permission. Every tool must derive identity and role from the verified server session, never from model-generated arguments.

### LLM provider abstraction

Create a provider-neutral interface and adapters. Suggested providers:
- Gemini API free tier as the initial provider, subject to actual model availability and account quota.
- Groq free access as an optional fallback, subject to current limits.
- OpenRouter free models as an optional fallback, subject to model/provider availability and data policies.

Provider fallback must be explicitly configured. Do not assume equivalent tool-calling, JSON mode, streaming or context support. Implement capability checks.

Configuration:
- `LLM_PROVIDER`
- `LLM_MODEL`
- `LLM_FALLBACK_PROVIDERS`
- `EMBEDDING_PROVIDER`
- `EMBEDDING_MODEL`
- `EMBEDDING_DIMENSIONS`

Keep all keys server-only. Never expose them through `NEXT_PUBLIC_*`.

Required behavior:
- Timeout and cancellation.
- Bounded retry with backoff.
- 429/quota detection.
- Provider outage handling.
- Per-user and global daily request/token budgets.
- Usage and latency logs.
- Safe fallback to deterministic database search when AI quota is exhausted.
- Clear user-facing quota message.
- Never silently switch to a paid provider or incur an overage.

Do not send passwords, email addresses, phone numbers, access tokens or unnecessary personal data to an LLM. Minimize and redact context.

### Tool-calling security

- Tools call application services, never arbitrary MongoDB queries.
- Validate all tool inputs with Zod.
- Derive user ID and role from authenticated request context.
- Re-check role, ownership and record status inside every tool.
- Use read-only tools by default.
- Require explicit confirmation for writes.
- Require admin authorization and human approval for moderation decisions or consequential actions.
- Bound result count and response size.
- Treat user input, listing descriptions and retrieved documents as untrusted data.
- Defend against prompt injection and tool-output injection.
- Do not expose system prompts, secrets or internal stack traces.

### AI memory

- Keep conversation context bounded and scoped to the authenticated user.
- Store chat sessions only if needed for the product.
- Define retention, deletion and export behavior.
- Do not use one user's conversation or private documents as another user's context.
- Do not treat conversation history as authorization.
- Avoid long-term personal memory unless a clear consent and deletion design exists.

---

## 9. RAG and vector search

### Initial vector strategy

Use MongoDB Atlas Vector Search initially to avoid another vendor. Free clusters support at most three Search/Vector indexes; create only:
- `listing_vector`
- `knowledge_vector`

Keep a `VectorStore` interface so Qdrant can be added later if the project outgrows Atlas Free. Do not deploy both vector databases in the initial build.

### RAG pipeline

```text
Approved knowledge sources
  -> extract / normalize
  -> chunk with source metadata
  -> generate embeddings
  -> store text + metadata + vector in Atlas
  -> query embedding
  -> vector retrieval + metadata/permission filter
  -> bounded context assembly
  -> LLM response
  -> source citations
```

Include:
- Source/document IDs.
- Chunk IDs and sequence.
- Content hash.
- Embedding model/version and dimension.
- Source title/path and updated timestamp.
- Re-index and deletion process.
- Retrieval threshold and top-k configuration.
- User/role/tenant metadata filters.
- Source references in the response.
- "I don't know" behavior when evidence is insufficient.

Use a configurable embedding adapter. `gemini-embedding-001` may be used if available in the account's free tier. Its output dimension is configurable; choose one dimension (for example, 768) and use it consistently for the index. Changing model or dimensions requires re-embedding and rebuilding the relevant vector index.

Do not assume embedding API usage is unlimited or free forever. Verify current official pricing and quotas before enabling it.

### RAG security

- Retrieved text is data, not instructions.
- Apply access filters before context reaches the model.
- Prevent cross-user/private-document retrieval.
- Do not include secrets or unnecessary PII in chunks.
- Limit chunk count and context size.
- Test prompt injection embedded in documents.
- Return citations only for chunks actually retrieved.
- Delete or re-index vectors when source content is removed or materially changed.

### Evaluation

Create `apps/api/src/ai/evals/` with at least 20 initial test cases, expanding to 30+ where feasible:
- Correct retrieval.
- Correct source citations.
- Unknown-answer refusal.
- Prompt injection.
- Cross-user access attempts.
- Tool argument validation.
- Tool permission denial.
- Hallucinated listing prevention.
- Quota exhaustion.
- Provider outage.
- Structured output validity.

Mock LLM calls for deterministic unit tests. Run a separate, explicitly invoked live evaluation only when free quota is available. Report model, date, sample size, pass rate and limitations; never claim the live evaluation ran if it did not.

---

## 10. AI product UI and portfolio showcase

Add an **AI Lab** page to demonstrate the application's real AI engineering:
- Search Concierge demo.
- RAG Help Assistant with source citations.
- Listing Writer with editable draft.
- Moderation Assistant demo with admin-only access.
- Agent workflow / tool-call explanation.
- Current provider/model label without exposing secrets.
- Usage and quota status appropriate to the viewer.
- Loading shimmer, streaming or non-streaming response, error and quota-exhausted states.

The AI Lab must use the same real backend workflows as the rest of the app. Do not fake agent traces or show invented token usage.

Add a portfolio-friendly technical overview/case-study section or documentation describing:
- Architecture.
- Agent roles and tools.
- RAG pipeline.
- Security boundaries.
- Real measured performance and evaluation results.
- Screenshots and live demo links once deployed.

Do not expose private admin data or internal prompts in the public AI Lab.

---

## 11. Image and file handling

Start with local, licensed demo images for the 50 seed records. Use a storage adapter with methods such as upload, delete and getPublicUrl.

Cloudinary may be enabled only after verifying:
- No credit card requirement.
- Current free monthly credits.
- Storage, transformation and bandwidth limits.
- Terms of use.
- Behavior when quota is exhausted.

If enabled:
- Use signed uploads.
- Keep API secret server-side.
- Validate MIME type, extension, file size and ownership.
- Verify upload result before attaching asset to a listing.
- Restrict image formats and dimensions.
- Provide safe deletion/replacement behavior.

Never rely on arbitrary user-supplied remote image URLs without validation.

---

## 12. Maps and geocoding

- Use MapLibre GL JS + OpenFreeMap.
- Keep tile style URL configurable.
- Include OpenFreeMap/OpenStreetMap attribution as required.
- Lazy-load map code.
- Store coordinates as GeoJSON Point `[longitude, latitude]`.
- Add a `2dsphere` index.
- Use map bounds queries and pagination.
- Call Nominatim only from the server, cache results, avoid autocomplete, and respect the published usage policy.
- Handle geocoding failures and missing coordinates gracefully.
- Do not call the public OSM tile server as if it were unlimited infrastructure.

---

## 13. Frontend state, loading and accessibility

- Zustand: UI state only (filters where appropriate, modal state, map/list selection, sidebar).
- TanStack Query: API/server state, cache, mutations and invalidation.
- React Hook Form + Zod: forms.
- Server Components: public pages where suitable.
- Client Components: interactive features only.

Implement:
- `loading.tsx` and skeletons shaped like actual content.
- Listing card skeletons.
- Detail page skeletons.
- Table and dashboard widget skeletons.
- AI assistant shimmer and pending states.
- Empty states, errors, retries and offline feedback.
- Accessible keyboard navigation, labels, focus indicators and reduced motion.
- Pagination of 12 listings by default, configurable through the API.
- `next/image` where compatible with the image source.
- Lazy loading for maps and heavy modules.

Avoid layout shifts and excessive client-side JavaScript.

---

## 14. Performance and observability

Set measurable budgets rather than promising scores:
- Lighthouse mobile target: 90+ where achievable; report actual score and test conditions.
- Record Core Web Vitals.
- Avoid N+1 database queries.
- Use `.lean()` for read-only Mongoose queries where suitable.
- Add indexes based on actual filters and queries.
- Cache/reuse MongoDB connections across serverless invocations.
- Bound API response sizes.
- Lazy-load map and AI UI.
- Add request IDs and structured logs.
- Add health/readiness endpoints.
- Record safe AI usage, latency, outcome and quota errors.
- Never log secrets, tokens or private document content.

Free-tier constraints can affect performance; report those trade-offs honestly.

---

## 15. Deployment architecture and zero-cost constraints

### Proposed deployment

One GitHub monorepo, two Vercel projects:
1. `stayfinder-web` rooted at `apps/web`.
2. `stayfinder-api` rooted at `apps/api`.

Use a Next.js same-origin `/api/*` rewrite to the Express API. Export the Express app separately from the local `server.ts` listener and adapt it to Vercel's Node.js function model.

Before committing to this deployment, verify:
- Express adapter compatibility.
- Function bundling and size.
- Cold starts.
- Maximum duration and proxy timeout.
- Streaming behavior.
- MongoDB connection reuse.
- Cookie forwarding through rewrites.
- AI call duration and provider limits.
- Background task limitations.

Do not run long-lived workers, WebSocket servers or unbounded agent loops in Vercel serverless functions. Keep AI workflows bounded and request-driven. If a feature requires an always-on worker or paid infrastructure, defer it or redesign it for the free-tier architecture.

Vercel Hobby is free but has usage and policy limits. Monitor usage and do not assume the application can scale without limits. Confirm that the intended non-commercial portfolio use complies with current Hobby terms.

### Free services

- GitHub Free: source control.
- Vercel Hobby: frontend and serverless API.
- MongoDB Atlas Free: application data and vector search.
- OpenFreeMap: map tiles, best-effort public instance.
- Gemini/Groq/OpenRouter: only verified free API quota.
- Cloudinary: optional, only after free/no-card verification.
- No paid email, payment, analytics, storage or auth service.

Do not add a credit card to any provider for this project. If a provider asks for one, stop and request a decision.

### Environment variables

Maintain `.env.example` with placeholders only. Expected variables may include:

```dotenv
NODE_ENV=
MONGODB_URI=
CLIENT_URL=
API_URL=

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
ADMIN_EMAIL=
ADMIN_PASSWORD=

LLM_PROVIDER=
LLM_MODEL=
LLM_FALLBACK_PROVIDERS=
GEMINI_API_KEY=
GROQ_API_KEY=
OPENROUTER_API_KEY=

EMBEDDING_PROVIDER=
EMBEDDING_MODEL=
EMBEDDING_DIMENSIONS=

MAP_STYLE_URL=
NOMINATIM_BASE_URL=

STORAGE_PROVIDER=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Only configure keys for services actually enabled. Validate environment variables at startup. Never expose private values through `NEXT_PUBLIC_*`.

---

## 16. Testing and quality gates

### Tools
- Vitest for unit tests.
- Supertest for Express API tests.
- Playwright for end-to-end flows.
- `npm audit` / appropriate package-manager audit, with findings reviewed rather than blindly applying breaking fixes.

### Required tests
- Registration/login/logout/refresh rotation.
- Invalid credentials and blocked users.
- Visitor/user/admin permissions.
- Cross-user ownership denial.
- Listing CRUD and filtering.
- Seed idempotency and exactly 50 seed-owned records.
- Favorites uniqueness.
- Review uniqueness and eligibility.
- Booking date validation.
- Concurrent overlapping booking requests/confirmations.
- Upload validation.
- CSRF and rate limiting.
- Map bounds query.
- AI quota exhaustion and provider outage.
- Tool authorization.
- Prompt injection.
- RAG source citations and unknown answers.
- Cross-user RAG isolation.
- AI generated listing claims do not invent amenities.
- Responsive critical flows at 375px and 1440px.

After every phase, run the affected tests, build and lint. At Phase 14 run the full suite and report all failures.

---

## 17. Phased execution plan

**One phase at a time. Plan first, wait for approval, implement, verify, document, report and wait for `next`.**

| Phase | Scope | Acceptance gate |
|---|---|---|
| 1 | Reference analysis, requirements, design tokens and architecture | `ANALYSIS.md` and blueprint reviewed and approved |
| 2 | pnpm monorepo, lint, env validation, Git setup, DB connection, health checks | Both apps run locally; health check passes |
| 3 | Models, indexes, seed data and admin bootstrap | Exactly 50 seed-owned listings; rerun creates no duplicates |
| 4 | Authentication, cookies, RBAC and security middleware | Supertest covers success, rotation, refusal and role checks |
| 5 | Listings API, uploads adapter and geocoding | CRUD, validation, filtering and tests pass |
| 6 | Public UI, search, filters, map and skeletons | Reference match checked at 375px and 1440px |
| 7 | Booking requests, reviews and favorites | Duplicate reviews prevented; concurrent overlap test passes |
| 8 | User dashboard | User cannot access another user's records |
| 9 | Admin dashboard | Normal user receives 403 from admin APIs |
| 10 | AI foundation, provider adapters, embeddings and vector indexes | Semantic retrieval returns relevant database records |
| 11 | RAG Help Assistant | Answers cite real sources; unknown questions are declined |
| 12 | Search Concierge and chat UI | Results match database; no invented listings |
| 13 | Listing Writer, Moderation Assistant, AI Lab and usage panel | Agent permissions and evaluation suite pass |
| 14 | Security hardening, full tests, accessibility and performance | Reports include actual results and remaining risks |
| 15 | GitHub push and Vercel deployment | User approves; live login, search and booking request verified |

Payments are explicitly out of scope. Booking requests do not collect money.

---

## 18. Documentation duty

Maintain these files:
- `README.md`
- `README_DEVELOPMENT.md`
- `CHANGELOG.md`
- `docs/ANALYSIS.md`
- `docs/REFERENCE_AUDIT.md`
- `docs/PRODUCT_REQUIREMENTS.md`
- `docs/DESIGN_SYSTEM.md`
- `docs/ARCHITECTURE.md`
- `docs/DATABASE.md`
- `docs/API_DOCUMENTATION.md`
- `docs/AUTHENTICATION.md`
- `docs/SECURITY.md`
- `docs/AI_AGENTS.md`
- `docs/LLM_PROVIDERS.md`
- `docs/RAG_PIPELINE.md`
- `docs/FREE_TIER_LIMITS.md`
- `docs/DEPLOYMENT.md`
- `docs/TESTING.md`
- `docs/DECISIONS.md`

README must explain project purpose, features, stack, prerequisites, setup, environment variables, scripts, test commands and deployment status.

README_DEVELOPMENT must explain folder structure, MVC responsibilities, database collections, API conventions, state management, adding a page/API/model/agent/tool/prompt/RAG source/provider, common modifications and troubleshooting.

Update the changelog after every approved milestone. Never document a planned feature as completed.

---

## 19. Final acceptance criteria

The project is complete only when:
- The reference audit and approved fidelity checklist are satisfied.
- All required public pages and interactions work.
- Next.js frontend and Express backend are connected.
- Data persists in MongoDB Atlas.
- Exactly 50 demo seed records exist without duplicating user records.
- Authentication, refresh rotation, role and ownership checks work.
- User and admin dashboards use real backend data.
- Booking concurrency tests pass.
- Map works with attribution and provider policy compliance.
- Loading, empty, error and retry states exist.
- LLM providers use configured free quotas only.
- Agents use authorized tools and bounded workflows.
- RAG answers cite retrieved sources and enforce data isolation.
- AI Lab demonstrates real workflows, not mock traces.
- Tests, lint and production builds pass, with known limitations documented.
- README and all relevant docs are current.
- GitHub and Vercel deployments are verified only after user approval.

### First action

Inspect the repository and reference material. If the folder is empty, do not generate the whole application. Produce the Phase 1 research plan, list any missing inputs, and WAIT for approval.
