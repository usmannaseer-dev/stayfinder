# StayFinder — Verified Free-Tier Limits (Verified 2026-12-22)

| Service | Cost / Card | Verified Limits & Caveats |
|---|---|---|
| **Vercel Hobby** | \$0, no overage billing | Strictly non-commercial. Fluid Compute: 300s max duration, 2 GB max memory, 1M invocations/mo, 4 Active CPU-hrs/mo, 360 GB-hrs provisioned memory, 100 GB Fast Data Transfer, 200 projects, 100 deploys/day. |
| **MongoDB Atlas M0 Free** | \$0, no card | 512 MB uncompressed data + indexes, 100 ops/sec, 500 concurrent connections, 10 GB in/out/week, multi-doc ACID transactions supported, **max 3 Atlas Search/Vector indexes combined** (StayFinder uses 2), **1 M0 cluster per Atlas Project (up to 250 projects/account)**, **auto-pauses after 30 idle days**. |
| **Google Gemini API Free** | \$0, no card | Per-project RPM/TPM/RPD dynamically enforced; `gemini-embedding-001` ~100 RPM / 30k TPM / 1,000 RPD; free-tier inputs may be reviewed by Google (PII redacted). |
| **Groq Free** | \$0, no card | ~10–30 RPM, 100–1,000 RPD, 8,000 TPM, 200,000 TPD. |
| **OpenRouter `:free`** | \$0, no card | 20 RPM, 50 RPD without \$10 credit purchase (resets 00:00 UTC). |
| **OpenFreeMap** | \$0, no key | No published request cap; best-effort public infrastructure (no SLA); attribution required. |
| **Nominatim (OSMF)** | \$0, no key | Hard 1 req/sec global limit; custom User-Agent mandatory; no autocomplete; no bulk geocoding; cache results. |
| **Cloudinary Free (Optional)** | \$0, no card | 25 rolling 30-day credits. Disabled by default (`STORAGE_PROVIDER=local`). |
| **GitHub Free** | \$0 | Unlimited public repos + Actions CI minutes. |
