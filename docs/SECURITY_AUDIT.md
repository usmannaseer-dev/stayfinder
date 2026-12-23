# StayFinder — Security & Secret-Scan Audit

> **Audit Date:** 2026-12-23  
> **Scope:** Full working tree, Git commit history (`main`), Next.js production client bundles, live deployed HTML/JS assets (`https://stayfinder-web-sepia.vercel.app`), `.gitignore`, `.env.example`, authentication, RBAC, CSRF, NoSQL injection, rate limiting, and AI security boundaries.

---

## 1. Secret & PII Scan Results

| Scan Target | Check Executed | Result | Findings |
|---|---|---|---|
| **Tracked Workspace Files** | POSIX ERE scan for Gemini (`AIza...`, `AQ....`), Groq (`gsk_...`), OpenRouter (`sk-or-v1-...`), GitHub (`ghp_`, `github_pat_`), private keys | **PASS** | `0` real secrets (only synthetic unit-test fixtures) |
| **MongoDB URIs in Repo** | `git grep -n 'mongodb+srv://'` | **PASS** | Only `.env.example` placeholder (`<stayfinder_user>:<password>@<stayfinder-cluster>`) |
| **Git Commit History** | `git log --all -p` secret/PII scan & `git log -- .env*` | **PASS** | `0` secrets, `0` `.env` files, `0` personal emails in history |
| **Git Commit Author Metadata** | Rewrote local unpushed commits to GitHub noreply (`191529695+usmannaseer-dev@users.noreply.github.com`) prior to first push | **PASS** | Zero personal Gmail addresses published in public Git metadata |
| **Next.js Client & Live Production JS Assets** | Scanned local `.next/static/**/*.js` and all live-fetched JS/HTML responses from `https://stayfinder-web-sepia.vercel.app` | **PASS** | `0` server secret names or values (`LEAKED_IN_JS_ASSETS: false`) |
| **`.gitignore` Coverage** | Verified `.env`, `.env.*`, `!.env.example`, `.env.local`, `.env.production`, `*.pem`, `*.key`, `*.secret`, `*credentials*.json` | **PASS** | `git check-ignore .env` confirmed ignored |
| **Vercel Secrets Storage** | `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `RATE_LIMIT_IP_SALT`, `ADMIN_PASSWORD`, `GEMINI_API_KEY` stored as `type: "sensitive"` on `stayfinder-api` only | **PASS** | Zero secrets configured on `stayfinder-web` |

---

## 2. Application Security Controls Verified Locally & in Live Production

- **Password Hashing:** `bcryptjs` (cost 12) + `8–72` UTF-8 byte Zod guard + dummy verify timing equalization on unknown emails.
- **Session Cookies & Reuse Detection:** Short-lived HS256 Access JWT (`15m`, zero PII) + rotating 256-bit opaque Refresh Token (`7d`, SHA-256 hashed in `refresh_tokens`). Verified live on `https://stayfinder-web-sepia.vercel.app/api/v1/auth/register`: host-only `sf_access` & `sf_refresh` cookies set with `HttpOnly`, `Secure`, `SameSite=Lax`, and `Cache-Control: private, no-cache, no-store, max-age=0`. Refresh rotation and logout (`204`, subsequent `/auth/me` returns `401`) verified live.
- **CSRF & CORS:** Strict origin allowlist (`CLIENT_URL` + `CLIENT_ALLOWED_ORIGINS`) with server-side `Origin`/`Referer` enforcement. Verified live on production: cookie-authenticated mutation with `Origin: https://evil-attacker.example` rejected with **`HTTP 403 CSRF_REJECTED`**.
- **NoSQL Injection & Mass Assignment:** Express 5-safe recursive `$`/`.` key sanitizer + Zod 4 `.strict()` schemas + explicit service DTO allowlists.
- **RBAC & IDOR:** Verified live on production: unauthenticated `/admin/stats` & `/ai/chat` return **`401`**; authenticated normal user calling `/admin/stats` & `/ai/moderate` returns **`403`**; cross-user listing/booking/session/feedback denial verified in integration tests.
- **Rate Limiting:** Serverless-safe MongoDB TTL atomic buckets (`rate_limit_buckets`), verified returning `HTTP 429 RATE_LIMITED` + `Retry-After`.
- **AI & RAG Boundaries:** Mandatory `redactPii()` pre-egress (including both `AIza*` and `AQ.*` Gemini keys), XML untrusted data delimiting, role pre-filtered Atlas `$vectorSearch` (`ADMIN-SOP-904` blocked for non-admin), citation verification, Listing Writer `fact_audit`, and zero key leakage on Gemini API errors.
- **Isolation from `gemini-ai-platform`:** Strictly verified zero inspection, modification, redeployment, or credential/database reuse of `gemini-ai-platform`.
