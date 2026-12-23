# StayFinder — Authentication & Security Architecture

## Authentication (`docs/AUTHENTICATION.md` & `docs/SECURITY.md` Summary)
- **Password Hashing:** `bcryptjs` (cost 12 in runtime, 6 in test) behind `PasswordHasher`, enforcing `8–72` UTF-8 bytes in shared Zod schema + dummy hash verify on unknown emails.
- **Token Architecture:**
  - `sf_access`: 15-minute HS256 JWT (`sub`, `role`, `jti`, `iss`, `aud` — zero PII), `httpOnly`, `SameSite=Lax`, `Secure` (prod), host-only (no `Domain=`), `Path=/`.
  - `sf_refresh`: 7-day 256-bit opaque random token stored strictly as SHA-256 hash in `refresh_tokens`, `httpOnly`, `SameSite=Lax`, `Secure` (prod), host-only, `Path=/api/v1/auth`.
  - **Atomic Rotation & Reuse Detection:** Refresh claims token atomically via `findOneAndUpdate`. Presenting a previously rotated/revoked token revokes the entire `familyId`, logs `auth.refresh.reuse_detected` in `AuditLog`, clears cookies, and returns `401 REFRESH_REUSE_DETECTED`.
  - **Blocked User Cutoff:** Live DB check on `authenticate` and `refresh` immediately rejects blocked accounts (`403 ACCOUNT_BLOCKED`).
- **Account Recovery:** Authenticated `POST /api/v1/auth/change-password` revokes all other sessions. Unauthenticated email password reset is deferred under the \$0 runtime budget (extension schema documented).

## Security Controls
- **CSRF Defense:** `SameSite=Lax` cookies + strict `Origin`/`Referer` allowlist matching `CLIENT_URL` on authenticated mutations (`403 CSRF_REJECTED`).
- **NoSQL Injection & Mass Assignment (Express 5-Safe):** Zod 4 `.strict()` schemas, Mongoose `strict: true` + `strictQuery: true` + `sanitizeFilter: true`, custom recursive `$`/`.` key sanitizer (avoiding Express 5-incompatible `express-mongo-sanitize`), explicit service DTO allowlists.
- **Headers & CSP:** Express `helmet()` (`default-src 'none'`), Next.js MapLibre-compatible CSP (`tiles.openfreemap.org`, `worker-src 'self' blob:`), `Cache-Control: private, no-cache, no-store, max-age=0` on all auth responses.
- **Serverless Rate Limiting:** Atomic MongoDB TTL buckets (`rate_limit_buckets`) on auth, writes, geocode, and AI routes (avoiding DB writes on public GETs to protect Atlas M0).
- **AI Security:** Mandatory `redactPii()` pre-egress, XML untrusted data delimiting, session-derived tool authorization, role-filtered `$vectorSearch`, deterministic citation & fact-audit post-checks.
