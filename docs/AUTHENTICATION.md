# StayFinder — Authentication Reference

See [SECURITY.md](./SECURITY.md) for the complete threat model.

- **Cookies:** `sf_access` (`Path=/`, 15m) and `sf_refresh` (`Path=/api/v1/auth`, 7d) — both `httpOnly`, `SameSite=Lax`, `Secure` in production, host-only (no `Domain` attribute).
- **Storage Policy:** Access and refresh tokens are never stored in `localStorage` or `sessionStorage`.
- **Single-Flight Refresh:** `apps/web/src/services/api-client.ts` serializes parallel `401` refreshes behind one in-flight promise to avoid false refresh-token reuse revocation.
- **Password Change:** `POST /api/v1/auth/change-password` verifies `currentPassword`, rotates `passwordHash`, revokes all existing refresh families, and issues a fresh session.
- **Deferred Extension:** Unauthenticated email reset (`PasswordResetToken` with SHA-256 hash & 15m TTL) is deferred until a verified cardless transactional email provider is approved.
