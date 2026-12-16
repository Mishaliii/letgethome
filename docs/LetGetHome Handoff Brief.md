# Let Get Home: Handoff Brief (v3)

Date: 16 Dec 2026. Developer: Mishal. Lead: Labeeb Sir.

How to use this file: paste the whole file at the start of any new Gemini or Antigravity chat, then say which step you are on. It is the single source of truth. Update it when the lead changes a decision.

---

## 1. What we are building

Let Get Home (letgethome.com) is a short-term stay booking platform in the style of OYO Rooms. Guests book a room or property by the hour or by the day. It is NOT monthly rental and NOT buy/rent/sell of property.

Three kinds of users in Phase 1:
- Guest: searches, views a property, books, pays, sees bookings.
- Owner (landowner): lists properties and rooms, sees bookings, income and payouts.
- Admin (our team): approves owners and properties, manages everything, sees all bookings and money.

Later phases: staff app, channel manager (OTAs), dynamic pricing, mobile apps, fractional ownership.

## 2. Decisions already made (confirmed by the lead on 15 Dec 2026)

- Product: OYO-style hourly and daily stays only.
- Database: PostgreSQL.
- Phase 1: public website + admin panel + owner panel.
- Mobile app: later, by another developer who knows Flutter. Our backend must therefore be a clean REST API with documentation.
- Hosting, domain and gateway details exist, but we build a DEMO first. Demo uses placeholder photos and test-mode payments.
- 16 Dec: add features and tools from OYO and Voye Homes, plus a chatbot (see section 18). The UI design exists as a canvas (home, results, detail, mobile home, chat) and must be followed.
- Backend is separate from LetGetGo and other projects. The other company websites will only carry promotion (banners and links) for Let Get Home. No shared code or database.

## 3. UI references

- Lead's sample screens (Realty Finder, a Qatar property portal, in /docs): THE LEAD LIKES THIS UI. Follow its layout, white background, orange and cream-gold colour feel and card style closely. It is a buy/rent/sell portal, so the content changes (see the mapping table below). Do NOT reuse the Realty Finder name, logo, photos or text, and do not use Qatar, Arabic or QAR content. Our brand is Let Get Home.
- voyehomes.com: destination icons row, search with destination / check-in / check-out / guests, villa cards with amenity chips, collections ("Trending", "Pool villas"), rewards, gift card, partner-with-us page.
- oyorooms.com: very simple search (location, dates, rooms/guests), city links, trust numbers, "list your property" call to action.
- Brand: the REAL Let Get Home logo file (orange roof, black "LETGET", orange "HOME"). Always use the image file at docs/logo/letgethome-logo.png, copied to apps/web/public/brand/logo.png. Never redraw, retype or recreate it as SVG or text. (An early UI draft redrew it and was wrong.) A badge icon (orange ribbon with double tick) exists: use it only for "Verified property" on properties an admin has actually verified.
- Rules: generous free space, large photos, several scrollable photos per property, mobile first, no lorem ipsum, no invented reviews, ratings or statistics.
- Colours: sample exact values from the Let Get Home logo and the sample screens: white page, strong orange for buttons, tags and search button, soft cream-gold band for highlighted sections, light grey for the footer area, dark grey text.
- Tools to take ideas from: oyorooms.com and voyehomes.com (search behaviour, hourly/daily choice, property cards, collections, owner sign-up call to action).

### Mapping the Realty Finder screens to Let Get Home

| Sample screen | Let Get Home version |
|---|---|
| Header: logo, Buy / Rent / Sell / Premium / Exclusive, country, language, avatar | Logo, Stays, Hourly, Daily, List your property, city picker, sign in / avatar. No Arabic or country switch in Phase 1. |
| Home hero: "FIND YOUR Dream House", big photo, arrows, search bar overlapping the bottom | Same layout. Headline for stays, for example "Find your stay, by the hour or by the day" (final copy from lead). Search bar: Hourly/Daily toggle, city or area, date, time or duration, guests, orange search button, "Advanced search" link. |
| Row of six feature icons under the search | Six trust points that are TRUE for us (for example: hourly stays, verified properties, instant confirmation, secure payment, free cancellation window, 24x7 support). Only claim what the product really does. |
| Premium Properties: 3 x 2 cards with orange type tag, PREMIUM label, stars, amenity icons, View All | Featured stays: orange tag (Hourly / Daily), price per hour or per night, amenity icons. Stars only when real reviews exist. |
| Photo banner with orange text panel and arrows ("Best city to invest in") | Destination or offer banner carousel (for example a city guide or a coupon). Real copy only. |
| Cream "Explore Properties Using Our" band with tabs (heat maps, loan eligibility) | Cream "Explore stays" band with tabs: By city, By amenity, Couple-friendly, Business stays, Pool stays. No heat maps or loan tools. |
| "Property of India" tabs and carousel with Favorite and Details buttons | "Popular in Kerala" tabs and carousel with Save and Details buttons. |
| "RealtyFinder Global" flag row | Dropped in Phase 1. Replace with "Our cities" row. |
| Latest News and "Only today" card | Travel tips or offers block, optional. |
| Footer: popular searches, popular areas, links, app store badges | Same layout. App store badges only after the mobile app exists. |
| Results page: sort by, result count, filter chips, horizontal result cards with Call / Email / Save, side promo with BOOK NOW, pagination, Recent viewed, Similar location, Area nearby | Same layout. Result card: photo, name, area, price, amenity icons, Hourly/Daily badge, Save, Book now. Calls and emails go through the platform, not directly to owners. |
| Filter page: removable search tag, "Email alert", rows of dropdowns | Filters: price, amenities, room type, guests, rating, hourly or daily. Email alert is Phase 2. |
| Detail page: title, location, reference ID, big gallery with thumbnails, photo / map / 360 / video buttons, contact card, share icons, facts table, amenities ticks, description with Read more, map, private note box, Recent viewed side list | Same layout. Booking card replaces the agent card: date or time picker, price breakdown, Book now. Facts table shows room type, capacity, check-in and check-out, policies. 360 and video buttons only when media exists. Private note box dropped. |

## 4. Tech stack (verified Dec 2026, re-verify versions when starting)

- Web: Next.js (App Router), React, TypeScript strict, Tailwind CSS, shadcn/ui.
- Backend: Node.js LTS, NestJS modular monolith, TypeScript.
- Database: PostgreSQL. ORM: Prisma ORM 7 (generally available, supports PostgreSQL). Notes for Prisma 7: ESM only, needs prisma.config.ts and a driver adapter, client middleware removed (use Client Extensions). The agent must follow current Prisma docs, not memory.
- Queue and cache: Redis with BullMQ (emails, expiring unpaid holds).
- Auth: email/phone OTP or email+password with roles GUEST, OWNER, ADMIN (STAFF later). Choose a simple option, decide in the plan.
- Payments: Razorpay in test mode (UPI and cards). A MockPaymentProvider first so the demo works with no account.
- Files: S3-compatible storage (Cloudflare R2 or S3) with signed URLs. Demo may use local storage behind an interface.
- Mobile later: Flutter. Not in Phase 1.

Why not MongoDB: bookings, money and ledgers are relational and need transactions. The business document's multi-tenant and MongoDB parts are not needed in Phase 1.

## 5. Core rules for the code

1. Modular monolith. One folder per domain module. Controllers are thin, services hold logic, repositories hold database access.
2. Modules talk through domain events, not by calling each other's services.
3. No double booking, ever. The database itself must refuse overlapping bookings for the same room: a PostgreSQL exclusion constraint on a time range (btree_gist). Prisma schema cannot express this, so it goes in a raw SQL migration.
4. A booking is always a time range [start, end). Hourly and daily bookings use the same table. Daily check-in and check-out times are settings.
5. Cleaning buffer: a configurable gap (minutes) after each booking before the room can be sold again.
6. Money is stored as integer paise, never floats. Currency INR.
7. The owner ledger is append-only. Corrections are new reversal entries, never edits.
8. Payment webhooks and booking creation are idempotent (idempotency key).
9. Unpaid bookings are held for a short time (default 10 minutes), then released by a background job.
10. Tax: GST rate is a configurable setting. The exact rate rules must be confirmed with the lead or an accountant. Never hardcode it.
11. No file over 300 lines. No secrets in git. A .env.example lists every variable.
12. Every feature ships with tests, and the agent shows test output before saying it is done.

## 6. Data model (starting point, the Architect agent may refine)

users (role), owner_profiles (status: PENDING / APPROVED / SUSPENDED), properties (owner, name, type HOTEL / VILLA / HOMESTAY / APARTMENT, address, city, lat, lng, status DRAFT / PENDING_REVIEW / ACTIVE / SUSPENDED, verified flag), rooms (property, name, capacity, amenities, photos), amenities, rate_plans (room, type HOURLY or DAILY, price, min hours, slot lengths such as 3h / 6h / 12h, active days), bookings (guest, room, start, end, type, status HELD / CONFIRMED / CANCELLED / COMPLETED / NO_SHOW, amounts, GST), payments, refunds, ledger_entries (append-only), payouts, documents (owner and property verification files), reviews (only from completed bookings), audit_log.

## 7. API modules for Phase 1

auth, users, owners, properties, rooms, rate-plans, availability, search, bookings, payments, ledger, payouts, reviews, admin, files, notifications (email only), audit.

## 8. Website pages (guest)

Home (search: city or area, date, time or hours, guests; destination row; featured collections), search results with filters (price, amenities, hourly or daily, rating) and map later, property detail (photo gallery, rooms, rates, amenities, policies, availability picker), checkout, payment result, my bookings, booking detail with cancel, sign in, list-your-property page for owners, about, contact, policies.

## 9. Owner panel

Sign up and wait for approval, add property and rooms with photos, set hourly and daily rates, calendar of bookings with manual block-out, bookings list, earnings and payouts statement (downloadable), document upload, profile.

## 10. Admin panel

Dashboard (today's bookings, revenue, pending approvals), approve or reject owners and properties, edit anything, all bookings and manual booking, refunds, payout runs, users, cities and areas, amenities, coupons (simple), content banners, audit log, settings (GST, hold time, buffer, commission percent).

## 11. Build order (one slice at a time, never several in one prompt)

Full prompts for every slice are in "LetGetHome Slice Prompts.md".

S00 rules and architecture files (Gemini only). S01 monorepo, database, seed. S02 auth and roles. S03 properties, rooms, rates, photos, approval. S04 availability, search, near me. S05 booking, payment, ledger, cancellation. S06 wallet, rewards, coupons, gift cards, referrals. S07 callbacks and notifications. S08 chatbot backend. S09 reviews, saved stays, collections. S10 web foundation and home. S11 web search, detail, checkout. S12 web accounts and rewards pages. S13 web chat widget, callback modal, near me. S14 owner panel. S15 admin panel. S16 demo polish and end-to-end tests. S17 deploy the demo.

## 12. Not in Phase 1

Mobile apps, staff app, channel manager (Booking.com, Agoda, Airbnb, MakeMyTrip: each needs partner approval), ML pricing, fractional ownership, multi-country, WhatsApp and SMS sending, cash wallet top-up or withdrawal. The ChannelAdapter idea stays in the design notes only.

## 13. Open questions (defaults used until the lead answers)

1. Hourly slot lengths. Default: 3, 6 and 12 hours.
2. Commission percent taken from owners. Default: 15, set in admin settings.
3. GST rules for room tariffs. Default: configurable rate, not hardcoded. Needs accountant.
4. First city. Default: Kochi and Trivandrum, then Kollam.
5. Does the owner approve each booking, or is it instant? Default: instant.
6. Cancellation and refund policy. Default: free until 24 hours before start for daily, 2 hours before for hourly.
7. Guest ID check at check-in. Default: record ID type and number only after booking, not before.
8. Login method. Default: email + OTP.
9. Rewards: tier names, thresholds and cashback percent. Default: Silver, Gold, Platinum, numbers left as placeholders in settings.
10. Gift cards: amounts and expiry. Default: set in admin settings, redeemed into wallet.
11. Wallet: credit only (cashback, refunds, gift credit), no top-up, no withdrawal. Check with an accountant before widening.
12. Chatbot provider and languages. Default: Gemini API behind a provider interface, mock answers when no key, English first.

## 14. Problems to remember

- The business plan's money figures are wrong. 365 nights x 55% x Rs 18,000 = about Rs 36 lakh a year per villa, not Rs 1.97 crore. Do not use its numbers in the product.
- Airbnb, MakeMyTrip, Booking.com and Agoda connections need partner approval. Do not promise them to the lead as Phase 1.
- Prisma 7 had no MongoDB connector. Irrelevant now that we use PostgreSQL.
- Never copy another company's logo, name or text.

## 15. Git (simple)

main always works. One short branch per slice: feat/auth, feat/properties, feat/search, feat/booking, and so on. Small commits. When tests pass, merge the branch into main and delete it. Nothing else.

## 16. Progress log (update after every slice)

- 15 Dec 2026: decisions confirmed by lead. Brief and prompts written. Nothing built yet.
- 15 Dec 2026: lead confirmed he likes the Realty Finder UI (white with orange and gold feel). UI now follows its layout closely, with Let Get Home branding and stay content. oyorooms.com and voyehomes.com remain tool and idea references.
- 16 Dec 2026: UI design canvas built (home, results, detail, mobile home, chat assistant). Logo fixed to use the real file. Added offers strip, rewards, gift card, near me, request a callback and chatbot. Prompts regenerated as slices S00 to S17. Nothing built yet.

## 17. UI tokens (from the design canvas)

- Fonts: Plus Jakarta Sans, weights 400 to 800.
- Orange for buttons, tags and link accents: #C94F00 (white text on it passes contrast). Bright orange for the round search button and calls to action on dark: #F25F00 with dark text #1F1F1F.
- Cream band: #FFE9C6. Light cream chips and icon circles: #FFF1DC. Soft page cream for panels: #FAF6EF. Offer card fill: #FFF6E6 with a dashed #E8B36A border.
- Text: #2B2B2B. Muted text: #5C5C5C. Dark panels: #1F1F1F and #2D2D2D. Footer grey: #EDEDED. Dividers: #EFEFEF. Card border: #EDE7DF. Input border: #D9D9D9.
- Shapes: cards 10px radius, buttons 6 to 8px, pills fully round, search button a circle. Content width 1352px with 44px side padding.
- Layout: white page, generous free space, large photos. Hero with a search card overlapping its bottom edge. Orange corner tag on every stay card (HOURLY or DAILY). Verified badge only for properties an admin verified.
- Mobile: 390px wide, touch targets at least 44px, no horizontal scroll.

## 18. Features added on 16 Dec (ideas from OYO and Voye Homes, plus chatbot)

- Request a callback (Voye has it): form on home, in chat and in the footer; admin sees a list.
- Stays near me (Voye has it): browser location, results sorted by distance.
- Offers and coupons strip: percent or flat codes with limits, managed in admin. All offer text in the design is placeholder.
- Rewards (Voye Rewards and OYO's membership idea): tiers with wallet cashback. Numbers come from settings, never hardcoded, and the design shows no real figures.
- Gift cards (Voye has them): buy, email, redeem into wallet.
- Referral credit.
- Collections (Trending, Pool stays, Couple friendly, Business stays), saved stays, recently viewed, similar stays, reviews after a completed stay.
- List your property call to action (both sites) leading to the owner signup.
- Chatbot: floating assistant on every page. It finds stays, checks slots, explains policies, shows stay cards and can create a callback request after the guest confirms. It cannot book, cancel, refund or change anything. Demo works with mock answers and no API key. Real mode uses the Gemini API through a provider interface. Anything about money or booking changes goes to a person.
