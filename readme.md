# Lumière — Salon & Atelier · Mock Website with Booking + Admin Console

A top-tier, dark-luxury salon website mock built for client presentation. Three surfaces share one mock data layer (browser `localStorage`), so the whole story — a customer books online → the salon team gets notified by text → the owner manages everything from the console — plays out live in the demo.

## What's inside

| File | Purpose |
|---|---|
| `index.html` | Public marketing site — hero, service menu with prices, the atelier, artists, hours & address |
| `book.html` | Customer booking wizard — service → artist/date/time → details → instant confirmation |
| `admin.html` | Operations console — Overview KPIs, Bookings list, Schedule, Text Marketing, SMS Notifications, Settings |
| `assets/salon.js` | Shared mock "backend": services, staff, clients, bookings, campaigns, SMS log (localStorage) |
| `assets/site.css` / `assets/admin.css` | Design system + page styles |
| `assets/booking.js` / `assets/admin.js` | Page logic |
| `assets/img/` | AI-generated editorial imagery — hero poster, atelier interior, work gallery, artist portraits |
| `assets/video/` | Hero background films — `hero-styling.mp4` (front page hero), `hero-blowdry.mp4` (work gallery) |

## Open it

Open `index.html` in any modern browser (or use the hosted preview link when deployed). No server, no build step, no dependencies — everything runs client-side.

**Brand font** — the official display font is **MADE Mirage** (MadeType), loaded locally from `assets/fonts/` (Regular 400 / Medium 500 / Bold 700) and applied to all headings, the logo, quotes and big numerals. Body text stays Jost for readability. A second client-supplied font (NCL Gasdrifo) was evaluated but excluded — its demo build renders broken glyphs for basic letters.

> ⚠️ **Font licenses:** both supplied fonts are **demo / personal-use versions**. Fine for this mock and for showcasing, but before the site goes live commercially, purchase the full licenses: MADE Mirage at <https://pixelsurplus.com/products/made-mirage>, NCL Gasdrifo at <https://enxyclo.gumroad.com>. Swapping in paid files = replacing the OTFs in `assets/fonts/` (keep the same filenames).

**Hero background** — the front page background is the client-supplied photo (`assets/img/hero-photo.jpg`), with a soft cream scrim tuned so the espresso headline stays readable over the left, calmer area of the shot. The blow-dry film remains in the Work gallery for motion.

**Media notes** — the hero videos autoplay muted and loop (standard browser behaviour, no sound); they fall back to a still poster image automatically if playback fails, on very slow connections, or when `prefers-reduced-motion` is set. All images and videos ship locally inside `assets/`, so nothing depends on an external CDN at demo time. Video footage is from Mixkit under the free Mixkit License; photography is AI-generated for this mock and free of third-party rights.

## Demo credentials (admin)

- URL: `admin.html`
- Email: `admin@lumiere-salon.example`
- Password: `lumiere2026`
- Or click **"Use demo account"**.

This is a front-end demo gate only — it is not real authentication.

## Suggested client demo script (5 minutes)

1. **The site** (`index.html`) — walk the hero, the price menu, the artists. Point out the brand: dark, editorial, champagne accents.
2. **The booking** (`book.html`) — pick *Balayage & Gloss*, an artist, today or tomorrow, a time, and fill details. Confirm — note the booking reference and the "team has been notified" promise.
3. **The backend** (`admin.html`, log in) — the **Overview** now shows today's numbers including your new booking; **Live SMS Activity** shows the staff alert that fired the moment you booked.
4. **Notifications** — the SMS log shows the staff alert + client confirmation texts. Toggle automations, hit **"Send tomorrow's reminders"** to queue reminder texts.
5. **Text Marketing** — pick the *We miss you* template, watch the recipient count, cost estimate and phone preview update, then **Send**. The campaign lands in history and the SMS log.
6. Bonus: **Bookings** filters/actions (confirm, complete, cancel), **Schedule** day view per artist, **Settings** team toggles.

## Where the data lives

- All mock data is stored in the browser's `localStorage` under `lumiere_salon_db_v1` — bookings made in the demo persist across reloads on that browser only.
- **Settings → Reset demo data** restores the original sample (seeded relative to today's date, so the calendar always looks alive).
- No data is sent anywhere; there is no real SMS gateway. All "texts" are simulated records in the console.

## Customization guide

| Change | Where |
|---|---|
| Brand name / logo text | `index.html`, `book.html`, `admin.html` (`.brand-name`), page `<title>`s |
| Colors | `assets/site.css` → `:root` tokens — beige-pink light theme for the public pages (`--bg #f6e7e2`, espresso ink `#33261f`, bronze accent `#7e5a28`); the admin console overrides back to dark via `body.theme-dark` in `assets/admin.css` |
| Brand font | `assets/fonts/made-mirage-{regular,medium,bold}.otf` + the `@font-face` rules and `--font-display` token in `assets/site.css` |
| Hero background photo | replace `assets/img/hero-photo.jpg` (used by the homepage hero and the booking-page banner) |
| Photography & portraits | replace files in `assets/img/` (artist portraits are named `st-1.jpg` … `st-5.jpg` to match `STAFF` ids in `salon.js`) |
| Fonts | Google Fonts `<link>` in each HTML head + `--font-display` / `--font-body` in `site.css` |
| Services, durations, prices | `assets/salon.js` → `SERVICES` (the site menu renders from this automatically) |
| Team / artists | `assets/salon.js` → `STAFF` |
| Sample clients & bookings volume | `assets/salon.js` → `seed()` (names, counts per day) |
| Marketing templates | `assets/admin.js` → `TEMPLATES` |
| SMS copy & staff number | `assets/salon.js` → `createBooking()` / `SALON_PHONE` |
| Address / hours / phone | `index.html` (Visit section + footer), `admin.html` (Settings → Salon Profile) |

## Quality coverage

- Responsive: desktop, tablet and mobile (admin sidebar collapses to a drawer; tables scroll).
- States: loading skeletons (admin first paint, slot availability check), empty states (filters with no match, quiet days, no campaigns), validation errors (adaptive messages, validated on blur, clear-as-you-fix), disabled/edge cases (closed Mondays, past time slots, double-booking protection, media playback failure → poster fallback).
- Accessibility: labelled inputs with `aria-describedby` errors, `:focus-visible` rings, `aria-pressed` toggles, `aria-current` steps/nav, table `scope` headers, chart text alternative, `prefers-reduced-motion` respected (videos are replaced by stills), semantic landmarks, decorative media marked `aria-hidden`.
- Contrast: body text ≥ 4.5:1 on both themes (beige-pink uses a deepened bronze accent for small text; the bright champagne is reserved for dark surfaces like photo captions); the hero uses espresso text over a cream scrim per the photo's light-palette analysis; status colors are theme-aware via tokens.

## Honest limitations (say this to the client)

This is a presentation-grade mock: booking, notifications and marketing are simulated in-browser. A production build would add real authentication, an SMS gateway (Twilio or similar), staff accounts/roles, payment capture and calendar sync — the flows shown here map 1:1 onto that architecture.
