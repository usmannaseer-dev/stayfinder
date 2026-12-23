# StayFinder — Database Schema & Index Documentation

**Engine:** MongoDB Atlas M0 Free (Dedicated `stayfinder` Atlas Project & Cluster; 512 MB cap, 100 ops/sec, 500 concurrent connections, replica set supporting multi-document ACID transactions).

## Collections (12)
1. **`users`** — Normalized unique `email`, `passwordHash` (`select: false`), `role` (`user | admin`), `isBlocked`, `blockedReason`, timestamps.
2. **`listings`** — `owner`, unique `slug`, `type`, whole-rupee `pricePerNight` (`PKR`), `city`, `neighborhood`, `location` (`GeoJSON Point`, `2dsphere` index), `images[]`, `amenities[]`, `status` (`pending | approved | rejected | archived`), `ratingAvg`, `ratingCount`, `bookingVersion` (ACID concurrency lock), `isSeed`, partial-unique `seedKey`, optional 768-dim `embedding` (`select: false`) + model/version/dimension metadata.
3. **`bookings`** — `listing`, `host`, `guest`, UTC midnight half-open `[checkIn, checkOut)`, `nights`, `guestCount`, `pricePerNightSnapshot`, `total` (`PKR`), `status` (`requested | confirmed | declined | cancelled | completed`), `idempotencyKey` (partial unique `{ guest, idempotencyKey }`). Zero payment fields.
4. **`reviews`** — Unique `{ user, listing }`, linked to eligible `booking`, `rating` (1–5), `comment`.
5. **`favorites`** — Unique `{ user, listing }`.
6. **`refresh_tokens`** — Unique SHA-256 `tokenHash`, `familyId`, `replacedByHash`, `revokedAt`, `revokedReason`, TTL index on `expiresAt`.
7. **`knowledge_chunks`** — Unique `chunkId`, `sourceId`, `visibility`, `allowedRoles[]`, `text`, `contentHash`, 768-dim `embedding` (`select: false`), embedding metadata.
8. **`chat_sessions`** — User-scoped bounded history (`$slice: -12`), 7-day sliding TTL on `expiresAt`.
9. **`agent_runs`** — Safe execution metadata (`provider`, `model`, `toolNames`, `stepCount`, `latencyMs`, `outcome`, `degradedMode`, optional `feedback`), 60-day TTL on `expiresAt`. Zero raw prompts/PII/secrets.
10. **`audit_logs`** — Append-only admin, booking, and security event trail.
11. **`rate_limit_buckets`** — Atomic `$inc` counters with TTL on `expiresAt` (auth/write rate limits, Nominatim 1 req/s throttle, daily AI budgets).
12. **`geocode_caches`** — Cached Nominatim responses (30d found / 24h miss TTL).

## Atlas Vector Search Indexes (2 of 3 Atlas M0 Slots)
Create these two Vector Search indexes in the StayFinder Atlas UI when enabling `ATLAS_VECTOR_SEARCH_ENABLED=true` (Slot 3 reserved for zero-downtime rebuilds):

### 1. `listing_vector` (collection: `listings`)
```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
    { "type": "filter", "path": "status" },
    { "type": "filter", "path": "city" },
    { "type": "filter", "path": "type" },
    { "type": "filter", "path": "pricePerNight" },
    { "type": "filter", "path": "guests" }
  ]
}
```

### 2. `knowledge_vector` (collection: `knowledgechunks`)
```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
    { "type": "filter", "path": "visibility" },
    { "type": "filter", "path": "allowedRoles" },
    { "type": "filter", "path": "sourceId" }
  ]
}
```
