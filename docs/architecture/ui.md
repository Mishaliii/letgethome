# Let Get Home — UI & Frontend Reference (`apps/web`)

Back to [ARCHITECTURE.md](../../ARCHITECTURE.md). Sources: [docs/LetGetHome Handoff Brief.md](../LetGetHome%20Handoff%20Brief.md) (Sections 3, 17, 18) and `docs/Let Get Home UI Design.pdf`.

---

## 1. Visual Tokens & Brand Rules

- **Font:** `Plus Jakarta Sans` (weights `400`–`800`).
- **Colours:** White page `#FFFFFF`; primary orange `#C94F00` (white text); bright orange `#F25F00` (search button & CTAs on dark `#1F1F1F` / `#2D2D2D`); cream band `#FFE9C6`; light cream chips `#FFF1DC`; soft page cream `#FAF6EF`; offer card `#FFF6E6` with dashed `#E8B36A` border; text `#2B2B2B` / muted `#5C5C5C`; footer `#EDEDED`; borders `#EDE7DF` / `#D9D9D9`.
- **Layout:** `1352px` max width (`44px` side padding), generous whitespace, `10px` card radius, `6–8px` button radius, mobile-first (`390px`+, min `44px` touch targets, no horizontal scroll).
- **Logo:** Always use the real file `docs/logo/letgethome-logo.png` copied to `apps/web/public/brand/logo.png` — never redraw or retype as SVG/text.
- **Verified Badge:** Render the orange ribbon double-tick badge **only** when `property.verified === true`.
- **Strict Exclusions:** Zero Realty Finder, OYO, or Voye branding/copy/photos; no Qatar/QAR/Arabic; no country/language switcher; no lorem ipsum; no invented star ratings or review counts.

---

## 2. Page Structure & New 16 Dec Features

- **Home:** Header (`Stays`, `Hourly`, `Daily`, `Collections`, `List your property`, city picker, `Sign in`), Hero + overlapping search bar (`Hourly`/`Daily`, city/area, date, time/duration, guests, **"Near me"** location button), 6-item trust strip, **Offers & Coupons strip** (dashed cream cards), `Featured stays` (3×2 grid), destination/offer banner, cream `Explore stays` tabs, `Popular in Kerala` carousel, **Rewards & Gift Card blocks** (Silver/Gold/Platinum tiers + buy/redeem CTA), `Our cities`, **Request a callback** form, `Own a property?` CTA, footer (with callback link).
- **Search Results:** Top search bar, **Stays near me** distance sorting when enabled, filter sidebar (price, type, amenities, verified-only), horizontal cards (`HOURLY`/`DAILY` tag, `Save`, `Book now`), pagination, `Stays nearby`.
- **Property Detail:** Gallery with scrollable thumbnails, sticky booking card (coupon + wallet credit preview), facts table, amenities, `Rooms and rates`, `Guest reviews` (empty state when none), `Policies`, `Similar stays nearby`.
- **Account & Growth Pages:** `My Bookings`, `Wishlist`, `Wallet & Rewards`, `Gift Cards` (buy/redeem), `Referrals`.
- **Floating Chat Widget:** Available on every page; supports stay search, slot/policy Q&A, stay cards, and confirmed callback creation.

> **Placeholder Notice:** All offer/coupon copy, reward tier perks/percentages, gift card sample amounts, and sample chat transcripts in the UI design are **placeholders** until confirmed by the lead.

---

## 3. Unconfirmed Claims Flagged from `Let Get Home UI Design.pdf`

Do **not** ship these as confirmed product claims or hardcoded copy until approved by the lead:
1. `"Self check-in available"` (Page 4, Harbour View Room).
2. `"Breakfast"` and `"Tea and coffee"` amenities/filters (Pages 1, 4, 6).
3. `"Couple friendly"`, `"Business stays"`, `"Pool stays"`, `"Near the beach"` collection/filter tags (Pages 2, 3) — require confirmed tagging rules.
4. `"Help when you need it"` / `"24x7 support"` trust point (Pages 1, 10) — Brief requires claiming only what the product actually provides.
5. Hardcoded `"12:00 PM"` check-in / `"11:00 AM"` check-out (Page 6) — must read from `admin_settings`.
6. Sample cancellation policy text (`2 hours` hourly / `24 hours` daily on Page 7) — marked *"Sample policy text, to be confirmed by Let Get Home"*.
7. Embedded `"Map"` block (Page 7) — Brief Section 8 marks map integration as *"map later"*.
