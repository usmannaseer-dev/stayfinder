# StayFinder — System Architecture

## 1. Request & Layering Architecture

```text
Browser (Next.js 16 — stayfinder-web)
  -> Same-origin /api/v1/* rewrite (host-only httpOnly cookies, no-store)
  -> Express 5 API (stayfinder-api, native Vercel Node.js Fluid Compute)
  -> Middlewares: requestId -> helmet -> cors -> json(100kb) -> cookieParser
     -> sanitize (Express 5-safe) -> ensureDb -> originCsrf -> rateLimit -> auth/rbac -> zodValidate
  -> Controllers (HTTP parsing & response mapping only)
  -> Services (business rules, ownership checks, ACID transactions, AuditLog)
  -> Repositories (.lean(), projections, session propagation)
  -> Mongoose 9 Models -> MongoDB Atlas M0 Free (`stayfinder` DB)
```

## 2. Frontend Architecture (`apps/web`)
- **Rendering:** Next.js 16 App Router with `next/font/google` (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`) and Tailwind CSS v4 CSS-first `@theme` tokens.
- **State Separation:** URL `searchParams` (shareable filters, bounds, sort, pagination) · TanStack Query v5 (all server state & cache invalidation) · Zustand v5 (ephemeral hover/pin/drawer/mobile map toggle only) · React Hook Form v7 + Zod v4 (forms).
- **HTTP Client (`services/api-client.ts`):** Single-flight silent `401` refresh lock prevents concurrent refresh token rotation races.
- **Maps:** Lazy-loaded `MapLibre GL JS` (`ssr: false`) consuming configurable OpenFreeMap vector styles with mandatory attribution and graceful WebGL fallback.

## 3. Strict Isolation from `gemini-ai-platform`
StayFinder maintains dedicated source control, dedicated Vercel projects (`stayfinder-web`, `stayfinder-api`), a dedicated MongoDB Atlas Project + M0 cluster + `stayfinder` database, a dedicated Google AI Studio project, and freshly generated secrets. Zero data, credentials, or deployment settings are shared with `gemini-ai-platform`.
