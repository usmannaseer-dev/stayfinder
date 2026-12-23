# StayFinder — REST API Documentation (`/api/v1`)

All responses use standard JSON envelopes:
- Single resource: `{ "data": {...}, "requestId": "..." }`
- Paginated list: `{ "data": [...], "meta": { "page", "limit", "total", "totalPages", "hasNext", "hasPrev" }, "requestId": "..." }`
- Error: `{ "error": { "code", "message", "details"?, "requestId" } }`

## Endpoints

| Group | Method & Path | Auth | Notes |
|---|---|---|---|
| **Health** | `GET /health/live`, `GET /health/ready` | Public | `/live` skips DB; `/ready` pings Atlas (`503` if paused) |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` | Public / Cookie | Sets host-only `sf_access` (15m) & `sf_refresh` (7d) with `Cache-Control: private, no-store` |
| **Auth** | `GET /auth/me`, `PATCH /auth/me`, `POST /auth/change-password` | `user \| admin` | Password change revokes all other refresh token families |
| **Listings** | `GET /listings` | Public | Filters: `q`, `city`, `type`, `minPrice`, `maxPrice`, `guests`, `bedrooms`, `amenities`, `bbox`, `checkIn`, `checkOut`, `sort`, `page`, `limit` (default `12`, max `50`) |
| **Listings** | `GET /listings/mine`, `GET /listings/:id`, `POST /listings`, `PATCH /listings/:id`, `DELETE /listings/:id` | Owner / Admin (read public if `approved`) | New listings start `pending`; `DELETE` soft-archives (`archived`) |
| **Bookings** | `POST /bookings`, `GET /bookings/mine?as=guest\|host`, `GET /bookings/:id` | `user \| admin` | Supports `Idempotency-Key`; only `confirmed` blocks dates |
| **Bookings** | `POST /bookings/:id/confirm`, `/decline`, `/cancel`, `/complete` | Host/Guest/Admin | `/confirm` uses ACID `bookingVersion` lock & auto-declines overlapping `requested` bookings |
| **Reviews** | `GET /listings/:id/reviews`, `POST /listings/:id/reviews`, `DELETE /reviews/:id` | Public read / Eligible guest write | 1 review per `{ user, listing }` after completed/past confirmed stay |
| **Favorites** | `GET /favorites`, `POST /favorites/:listingId`, `DELETE /favorites/:listingId` | `user \| admin` | Unique `{ user, listing }` |
| **Utilities** | `POST /geocode`, `POST /uploads/signature` | `user \| admin` | Server-side cached Nominatim (`1 req/s`); uploads `501` while `STORAGE_PROVIDER=local` |
| **Admin** | `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/:id/block`, `GET /admin/listings`, `PATCH /admin/listings/:id/approve`, `PATCH /admin/listings/:id/reject`, `GET /admin/bookings`, `GET /admin/audit-logs` | `admin` (`403` for normal users) | Every mutation appends to `AuditLog` |
| **AI** | `POST /ai/chat`, `POST /ai/listing-draft`, `POST /ai/moderate` (`admin`), `POST /ai/feedback`, `GET /ai/usage`, `GET /ai/sessions`, `DELETE /ai/sessions/:id` | `user \| admin` (`/moderate` `admin`) | Non-streaming JSON; daily MongoDB quotas; deterministic fallbacks |
