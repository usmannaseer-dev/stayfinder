# StayFinder — Airbnb Reference Website Audit

> **Audit Date:** 2026-12-23  
> **Reference URL:** https://www.airbnb.com/  
> **Method:** Approved browser integration check (`chrome_devtools` MCP) followed by public UX/product research per user instruction.  
> **Scope:** Stays/property marketplace patterns only. Original StayFinder identity, copy, and assets; zero Airbnb branding or proprietary code copied.

---

## 1. Inspection Method & Explicit Limitations

### Browser Integration Check
- Checked the configured Chrome DevTools browser subagent twice (`2026-12-22` and `2026-12-23`).
- **Observed Blocker:** `ENOENT: no such file or directory, open 'C:\Users\SS\AppData\Local\Google\Chrome\User Data\DevToolsActivePort'` (Chrome remote debugging was not active; no alternative browser MCP server is installed; `reference/` contains no screenshots).

### Documented Limitations (Facts vs. Research Inference)
1. **No Live Browser DOM/CSS Measurement:** Exact live pixel values, scroll-sticky thresholds, and CSS animation curves on `airbnb.com` were not measured live in Chrome.
2. **No Live Multi-Viewport Screenshots (`375px`, `768px`, `1440px`):** Responsive transitions are derived from publicly documented Airbnb UX analyses and international marketplace ergonomics.
3. **No Live Authenticated/Host/Admin Flows:** Logged-in guest trips, host reservation management, and internal admin moderation are gated and derived from StayFinder's product specification.
4. **No Live Pakistan/PKR Geo-Localized Capture:** Currency formatting uses standard `Intl.NumberFormat('en-PK')` (`PKR 18,500`).
5. **Re-Verification Path:** If Chrome remote debugging or screenshots in `reference/` are supplied later, this audit can be supplemented with live viewport verification without breaking backend contracts.

---

## 2. Publicly Researched UX Patterns & StayFinder Translation

| Area | Researched Airbnb Pattern | StayFinder Original Adaptation |
|---|---|---|
| **Header & Navigation** | Photography-first white canvas, top category pillars (`All`, `Homes`, `Hotels`, `Experiences`, `Services`), host CTA, account menu. | Stays-only top bar with original StayFinder wordmark, segmented `SearchPill`, **AI Lab** nav item, **List a Stay / Dashboard**, and Auth menu. Adjacent verticals (`Hotels`, `Experiences`, `Services`) excluded. |
| **Category Discovery Strip** | Horizontally scrollable icon-and-label bar beneath header with active underline indicator enabling inspirational browsing. | Horizontally scrollable Pakistan stay categories (`All Stays`, `Apartments`, `Villas`, `Guest Houses`, `Mountain Cabins`, `Studios`, `Farmhouses`) synced directly to URL `?type=`. |
| **Search Pill** | Floating segmented pill (`Where`, `When`, `Who`) with high-contrast circular search CTA; compacts smoothly on mobile (`375px`). | Segmented `SearchPill` (`City / Keyword`, `Check-in / Check-out`, `Guests`) with Indus Teal search button; opens clean sheet/popover on mobile `375px`. |
| **Search Results & Map Split** | Desktop side-by-side list + interactive map; pill-shaped price pins inverting on hover/select; floating "Search this area" button; mobile `375px` stacks cards with centered floating **"Show map" / "Show list"** pill. | Desktop `>=1024px` 58%/42% split view using **MapLibre GL JS + OpenFreeMap**; PKR price pills synced with card hover via Zustand; explicit **"Search this area"** button (prevents pan-fetch storms on Atlas M0); mobile floating Map/List toggle lazy-loading MapLibre only on tap. |
| **Filters & Pagination** | Quick filter chips + bottom-sheet/modal "All Filters" (type, price range, bedrooms, amenities) with sticky Clear/Apply footer; mobile infinite scroll. | URL-synced `FilterDrawer` (PKR range, type, guests, bedrooms, amenities, sort) with Clear/Apply footer. **Intentional StayFinder improvement:** numbered pagination (`12/page` default) for deterministic API bounds, bookmarkable URLs, and keyboard accessibility. |
| **Listing Detail (PDP)** | Asymmetric 5-photo desktop collage hero + "Show all photos" lightbox; 2-column body with left storytelling/amenities/map/reviews and right floating sticky booking card; mobile sticky bottom bar. | 5-photo desktop bento hero + lazy lightbox; 2-column body + sticky `BookingRequestWidget` (PKR nights breakdown + **"Request only — no payment collected"** disclaimer) + mobile sticky bottom booking bar. |
| **Trust, Reviews & Favorites** | Aggregate ratings, review list, floating card heart icon with wishlist sync. | Zero fabricated badges or seed reviews (`ratingCount === 0` displays "New stay" rather than fake stars). Eligible guest reviews (1 per `{ user, listing }`) + optimistic heart toggle persisted via `/api/v1/favorites`. |
| **Loading, Empty & Error States** | Content-shaped shimmer skeletons preventing layout shift (CLS). | Exact-geometry `loading.tsx` skeletons for cards, detail page, map, tables, and AI chat; clear empty states with filter reset; error retry cards; deterministic search fallback on AI quota exhaustion. |

---

## 3. Page-by-Page Reference Fidelity Checklist

- [ ] **Homepage (`/`)**: Responsive `1/2/3/4` grid across `375px`/`768px`/`1024px`/`1440px`, `SearchPill`, `CategoryBar`, card skeletons, footer.
- [ ] **Search & Map (`/stays`)**: Desktop split view (`>=1024px`), mobile Map/List toggle (`375px`), price pins + hover sync, "Search this area", `FilterDrawer`, `12/page` pagination.
- [ ] **Listing Detail (`/stays/[id]`)**: 5-photo hero + lightbox, sticky booking card (`1440px`) / bottom bar (`375px`), booked dates display, amenities, mini-map, reviews + eligible review form.
- [ ] **Auth (`/login`, `/register`)**: Accessible validation, generic auth errors, safe `?next=` return flow.
- [ ] **User Dashboard (`/dashboard/*`)**: Guest Trips, Host Requests (Confirm/Decline), My Listings CRUD + map pin + AI Listing Writer, Favorites, Profile + Change Password.
- [ ] **Admin Dashboard (`/admin/*`)**: Stats, Pending Listings Approve/Reject + AI Moderation Assistant advisory panel, Users Block/Unblock, Bookings, Audit Logs.
- [ ] **AI Lab (`/ai-lab`)**: Search Concierge, RAG Help Assistant with citations, Listing Writer, Admin-gated Moderation Assistant, real Trace Inspector, Quota Meter.
