# StayFinder — Security & Secret-Scan Audit

> **Audit Date:** 2026-12-23  
> **Scope:** Full working tree, Git commit history (`main`), Next.js production client bundle (`apps/web/.next/static/`), `.gitignore`, `.env.example`, authentication, RBAC, CSRF, NoSQL injection, rate limiting, and AI security boundaries.

---

## 1. Secret & PII Scan Results

| Scan Target | Check Executed | Result | Findings |
|---|---|---|---|
| **Tracked Workspace Files** | POSIX ERE scan for Gemini (`AIza...`), Groq (`gsk_...`), OpenRouter (`sk-or-v1-...`), GitHub (`ghp_`, `github_pat_`), private keys | **PASS** | `0` secret matches outside unit test fixtures and redactor regexes |
| **MongoDB URIs in Repo** | `git grep -n 'mongodb+srv://'` | **PASS** | Only `.env.example:20` placeholder (`<stayfinder_user>:<password>@<stayfinder-cluster>`) |
| **Git Commit History** | `git log -p -G <secret-regex>` & `git log -- .env*` | **PASS** | `0` secrets and `0` `.env` files ever committed |
| **Next.js Client Bundle** | Scan `apps/web/.next/static/**/*.js` for `GEMINI_API_KEY`, `MONGODB_URI`, `JWT_*`, `ADMIN_PASSWORD` | **PASS** | `0` server secret names or values in browser bundles |
| **Personal Emails / Phones in Files** | `git grep` for personal email domains & Pakistani phone patterns | **PASS** | `0` personal emails or phone numbers in tracked source/docs |
| **`.gitignore` Coverage** | Verified `.env`, `.env.*`, `!.env.example`, `.env.local`, `.env.production`, `*.pem`, `*.key`, `*.secret`, `*credentials*.json` | **PASS** | All secret/env patterns ignored |
| **Git Commit Author Header** | Inspected `git log --format="%an <%ae>"` | **ADVISORY** | Local commits inherited your global `~/.gitconfig` personal Gmail address. Before pushing publicly, optionally switch local author to GitHub's noreply address (`git config user.email "<id>+<username>@users.noreply.github.com"`) and amend/squash initial commits if you prefer not to publish your personal email in Git metadata. |

---

## 2. Application Security Controls Verified by Automated Tests

- **Password Hashing:** `bcryptjs` (cost 12 in runtime) + `8–72` UTF-8 byte Zod guard + dummy verify timing equalization on unknown emails.
- **Session Cookies & Reuse Detection:** Short-lived HS256 Access JWT (`15m`, zero PII) + rotating 256-bit opaque Refresh Token (`7d`, SHA-256 hashed in `refresh_tokens`), host-only `httpOnly`, `SameSite=Lax`, `Secure` (prod), `Cache-Control: private, no-cache, no-store, max-age=0`. Reusing an old refresh token atomically revokes the entire `familyId` (`REFRESH_REUSE_DETECTED`, verified in Supertest).
- **CSRF & CORS:** Strict `CLIENT_URL` CORS allowlist + `Origin`/`Referer` validation on cookie-authenticated mutations (`403 CSRF_REJECTED`, verified in Supertest).
- **NoSQL Injection & Mass Assignment:** Express 5-safe recursive `$`/`.` key sanitizer + Zod 4 `.strict()` schemas + explicit service DTO allowlists (verified in unit & integration tests).
- **RBAC & IDOR:** Visitor `401`, normal user `403` on `/admin/*` and `/ai/moderate`, cross-user listing/booking/session/feedback denial `403`, immediate live session cutoff when admin blocks a user.
- **Rate Limiting:** Serverless-safe MongoDB TTL atomic buckets (`rate_limit_buckets`), verified returning HTTP `429 RATE_LIMITED` + `Retry-After`.
- **AI & RAG Boundaries:** Mandatory `redactPii()` pre-egress, XML untrusted data delimiting, role pre-filtered `$vectorSearch` (`ADMIN-SOP-904` blocked for non-admin), citation verification, Listing Writer `fact_audit`, and zero key leakage on Gemini API `403`/`429` errors.
- **Isolation from `gemini-ai-platform`:** Verified zero references to `gemini-ai-platform` credentials, repositories, databases, or deployment IDs.
