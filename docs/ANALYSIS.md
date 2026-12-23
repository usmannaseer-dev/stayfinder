# StayFinder — Product & System Analysis

> **Phase:** 1 (Completed)  
> **Reference Product:** [Airbnb](https://www.airbnb.com/) (stays/property marketplace scope only)  
> **Market & Currency:** Pakistan (`PKR`, integer rupees) — 50 clearly marked seed demo listings across Lahore, Islamabad, Karachi, Hunza, Murree, Skardu, Swat, Multan, and Rawalpindi.  
> **Budget & Isolation:** \$0 runtime budget; strictly isolated from `gemini-ai-platform` (separate GitHub repo, dedicated Vercel projects, dedicated MongoDB Atlas Project/M0 cluster/database, separate AI Studio project, zero shared secrets).

---

## 1. Product Positioning & Scope Boundary

StayFinder is a non-commercial, international-quality full-stack MERN + Generative AI portfolio marketplace for discovering and requesting property stays in Pakistan.

### In Scope (Release 1)
- Public property discovery homepage, search, filters, sorting, numbered pagination (`12/page` default), and interactive vector map (`MapLibre GL JS + OpenFreeMap`).
- Listing detail pages (5-photo gallery + lightbox, amenities, host summary, location mini-map, unavailable date ranges, real reviews).
- Booking request lifecycle (`requested -> confirmed | declined | cancelled | completed`) with transactional concurrency protection and **zero payment processing**.
- Reviews (1 per user per listing after eligible confirmed/completed stay) and Favorites (unique wishlist toggle).
- Unified authenticated User Dashboard (Guest trips, incoming Host requests, Host listing CRUD with server-side Nominatim geocoding, Favorites, Profile + authenticated password change).
- Admin Dashboard (platform stats, listing moderation queue Approve/Reject, user Block/Unblock, bookings oversight, immutable `AuditLog`).
- Real AI subsystem powered by LangGraph.js and MongoDB Atlas Vector Search: **Search Concierge**, **RAG Help Assistant** (with verifiable citations), **Listing Writer** (fact-checked drafts), **Moderation Assistant** (admin-only advisory), and **AI Lab** (`/ai-lab`).

### Explicitly Out of Scope
- Payment gateways, card processing, payouts, or financial ledgers.
- Airbnb adjacent verticals (`Hotels`, `Experiences`, `Services`).
- Unauthenticated email password reset (deferred due to \$0 cardless transactional email constraint; authenticated password change is supported).
- Always-on background workers, WebSockets, or paid cloud infrastructure.

---

## 2. Core User Journeys

### Guest Journey
1. Discover stays on `/` via horizontal property-type strip or segmented `SearchPill` (`Where`, `When`, `Who`), or refine on `/stays` using `FilterDrawer` + split interactive map ("Search this area").
2. Open `/stays/[id]`, inspect gallery, amenities, PKR nightly rate, and booked date ranges.
3. Submit a booking request (authenticated; prompted via `/login?next=...` if anonymous) with `Idempotency-Key`; status becomes `requested` (no payment collected).
4. Track request in `/dashboard/bookings` ("My Trips"), cancel prior to check-in if needed, and leave 1 verified review after a past confirmed/completed stay.

### Host Journey
1. Open `/dashboard/listings/new`, enter stay facts, pin location on `LocationPickerMap` (with optional server-side Nominatim lookup), and optionally generate a fact-checked title/description via **AI Listing Writer**.
2. Submit listing (`status: 'pending'`); once approved by an admin, it appears publicly on `/stays` and is vector-indexed.
3. Manage incoming booking requests in `/dashboard/bookings` ("Host Requests"): confirm (atomically locks dates and auto-declines competing overlapping requests) or decline.

### Admin Journey
1. Review pending listings in `/admin/listings`; optionally invoke **AI Moderation Assistant** for advisory risk flags and duplicate detection.
2. Manually Approve or Reject (with mandatory reason); action is written to `AuditLog`.
3. Manage user access (`PATCH /admin/users/:id/block`, revoking active refresh sessions), inspect bookings, and review platform/AI health in `/admin` and `/admin/audit`.

---

## 3. Role-Based Access & Ownership Summary

StayFinder uses two roles (`user | admin`). Every authenticated `user` may act as Guest or Host dynamically based on resource ownership verified server-side:

| Domain | Visitor | User (`role: 'user'`) | Admin (`role: 'admin'`) |
|---|---|---|---|
| Approved public stays, map bounds, public reviews | Read | Read | Read |
| Profile, change password, favorites | 401 | Own only | Own only |
| Create listing (`status: 'pending'`) | 401 | Allow | Allow |
| Edit / archive listing | 401 | Own listing only (allowlisted fields) | Any |
| Request booking | 401 | Approved stays (not own listing) | Approved stays (not own) |
| View / cancel / confirm / decline booking | 401 | Guest (view/cancel) or Host (view/confirm/decline) | Any |
| Create / delete review | 401 | Eligible guest / own review | Eligible guest / any delete |
| `/admin/*` & `POST /ai/moderate` | 401 | **403 Forbidden** | Allow (audited) |
| `/ai/chat`, `/ai/listing-draft`, `/ai/feedback`, `/ai/usage` | 401 | Own scope | Own + global usage |

---

## 4. High-Level Architecture Summary

```text
Browser (Next.js 16 App Router — stayfinder-web)
  -> Same-origin /api/v1/* rewrite (host-only httpOnly cookies, no-store)
  -> Express 5 API (stayfinder-api — MVC: routes -> middlewares -> controllers -> services -> repositories -> Mongoose 9)
  -> MongoDB Atlas M0 Free (dedicated `stayfinder` Atlas Project & Cluster; 12 collections + 2 Vector Search indexes)
  -> AI Subsystem (LangGraph.js <=5 steps -> typed Zod tools -> services / Atlas $vectorSearch -> Gemini Free API + opt-in free fallbacks)
```
