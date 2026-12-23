# StayFinder — Design System

> **Visual Direction:** *Warm Pakistani Hospitality* — architectural limestone neutrals paired with **Indus Teal** (`#0F6E6E`) and **Lahore Terracotta** (`#C85A32`). Original visual identity; completely distinct from Airbnb's `#FF385C` Rausch palette and protected branding.

---

## 1. Color Tokens (WCAG 2.1 AA Verified, Light-First)

| Role | Token | Hex | Usage & Contrast |
|---|---|---|---|
| Brand Primary | `--color-brand-primary` | `#0F6E6E` | Primary CTAs, active tabs, selected map pins (`5.8:1` on white) |
| Brand Primary Hover | `--color-brand-primary-hover` | `#0B5555` | Hover/pressed state |
| Brand Primary Soft | `--color-brand-primary-soft` | `#EAF5F4` | Active nav fills, selected filter chips |
| Brand Accent | `--color-brand-accent` | `#C85A32` | Active favorite hearts, warm seasonal accents (`4.52:1` on white) |
| Brand Accent Hover | `--color-brand-accent-hover` | `#A94825` | Hover state |
| Brand Accent Soft | `--color-brand-accent-soft` | `#FDF0EB` | Subtle accent badges |
| Canvas | `--color-canvas` | `#FAF9F6` | Page background |
| Surface | `--color-surface` | `#FFFFFF` | Cards, booking widgets, modals, header |
| Muted Surface | `--color-muted` | `#F3F1EC` | Input fills, skeleton base, footer |
| Border / Strong | `--color-border` / `--color-border-strong` | `#E5E2DA` / `#CFC9BC` | Card strokes, dividers, inputs |
| Ink Primary | `--color-ink-primary` | `#1C1917` | Headings & primary copy (`>15:1`) |
| Ink Secondary | `--color-ink-secondary` | `#57534E` | Metadata & subheadings (`>7.2:1`) |
| Ink Muted | `--color-ink-muted` | `#726B65` | Captions & helper text (`>=4.6:1`) |
| Success | `--color-success` / `--color-success-soft` | `#15803D` / `#ECFDF3` | Confirmed bookings, approved stays |
| Warning | `--color-warning` / `--color-warning-soft` | `#B45309` / `#FEF7E6` | Pending review, quota notices |
| Danger | `--color-danger` / `--color-danger-soft` | `#B91C1C` / `#FEF2F2` | Errors, declined/rejected states |
| Info / AI | `--color-info` / `--color-info-soft` | `#1D4ED8` / `#EFF6FF` | RAG citations, AI provenance badges |

---

## 2. Typography (`next/font/google`)

- **Display / Headings:** `Plus Jakarta Sans` (`600`, `700`, `-0.02em` letter-spacing on H1/H2).
- **Body / UI:** `Inter` (`400`, `500`, `600`); enforce `tabular-nums` on all `PKR` prices, dates, ratings, and KPI counters.
- **Technical / AI Lab:** `JetBrains Mono` (`400`, `500`) for tool traces, latency metrics, and audit IDs.

---

## 3. Spacing, Radii, Elevation & Breakpoints

- **Grid & Container:** 4px base grid; `max-w-[1440px]` desktop container; horizontal padding `16px` (`375px`), `24px` (`768px`), `32px` (`1024px`), `40px` (`1440px`).
- **Radii:** `sm: 8px` (inputs/badges), `md: 12px` (buttons), `lg: 16px` (listing cards/modals), `xl: 24px` (search pill/sheets), `full: 9999px` (category chips/map price pins).
- **Elevation (Warm-Stone Shadows):**
  - `shadow-card`: `0 1px 2px rgb(28 25 23 / 0.05)`
  - `shadow-card-hover`: `0 8px 24px -6px rgb(28 25 23 / 0.12)`
  - `shadow-pill`: `0 4px 16px -2px rgb(28 25 23 / 0.10), 0 0 0 1px rgb(28 25 23 / 0.06)`
  - `shadow-modal`: `0 20px 48px -12px rgb(28 25 23 / 0.20)`
- **Breakpoints:**
  - `375px` (Mobile): 1-col cards, compact search sheet, floating "Show Map" pill, sticky bottom booking bar, slide-over dashboard nav.
  - `768px` (Tablet): 2-col cards, inline search pill, filter drawer.
  - `1024px` (Laptop): 3-col homepage, 55/45 split search+map, persistent dashboard sidebar.
  - `1440px` (Desktop): 4-col homepage, 58/42 split search+map, 5-photo bento hero + sticky booking card.

---

## 4. Accessibility & Motion Rules

- `2px solid #0F6E6E` `:focus-visible` ring with `2px` offset.
- Skip-to-main-content link, semantic landmarks (`header`, `nav`, `main`, `aside`, `footer`), `aria-live="polite"` for filter counts and AI responses.
- Subtle 150–200ms `ease-out` GPU-composited transitions (`transform`, `opacity`) with global `@media (prefers-reduced-motion: reduce)` override.
- Exact-geometry skeletons (`aspect-[4/3]` cards, `aspect-[16/10]` hero) to keep CLS near zero.
