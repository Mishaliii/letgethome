# Let Get Home — System Architecture Index (`ARCHITECTURE.md`)

**Source of truth:** [docs/LetGetHome Handoff Brief.md](docs/LetGetHome%20Handoff%20Brief.md) (v3, 16 Dec 2026) and [GEMINI.md](GEMINI.md).
**Detailed Specs:** [data-model.md](docs/architecture/data-model.md) · [flows.md](docs/architecture/flows.md) · [availability.md](docs/architecture/availability.md) · [api.md](docs/architecture/api.md) · [ui.md](docs/architecture/ui.md)

---

## 1. System Context & Container Diagrams

```mermaid
flowchart LR
    Guest["Guest (Web)"] --> Platform["Let Get Home Platform (Phase 1)"]
    Owner["Owner (Web)"] --> Platform
    Admin["Admin (Web)"] --> Platform
    Platform --> Pay["Razorpay Test / MockPaymentProvider"]
    Platform --> Files["Supabase S3-Compatible / Local Storage"]
    Platform --> Mail["Email / SMTP Provider"]
    Platform --> AI["Gemini API / Mock ChatProvider"]
```

```mermaid
flowchart TB
    Clients["Guest Website · Owner Panel · Admin Panel"] --> Web["apps/web (Next.js 16, React 19, Tailwind 4, shadcn/ui)"]
    Web -->|HTTPS JSON + JWT| API["apps/backend (NestJS 12 Modular Monolith, Node 26 LTS)"]
    API <--> Bus["In-Process Domain Event Bus"]
    API -->|Prisma 7 @prisma/adapter-pg (DATABASE_URL)| PG[("Supabase PostgreSQL + btree_gist\n(DIRECT_URL for migrations)")]
    API --> Cron["@nestjs/schedule (1-min) + JobQueue (jobs table)"]
    Cron --> PG
    API --> Adapters["PaymentProvider · StorageProvider (Supabase S3) · ChatProvider"]
```

---

## 2. Backend Domain Modules (`apps/backend/src/modules/`)

Modules communicate via domain events—never direct cross-module service calls.

| Module | Ownership |
| :--- | :--- |
| `auth`, `users` | OTP/password login, JWT/sessions, role guards (`GUEST`, `OWNER`, `ADMIN`), user accounts. |
| `owners`, `admin`, `audit` | Owner KYC (`PENDING`/`APPROVED`/`SUSPENDED`), approvals, `admin_settings`, `audit_logs`. |
| `properties`, `rooms`, `rate-plans` | Listings (`DRAFT`/`PENDING_REVIEW`/`ACTIVE`/`SUSPENDED`), `verified` flag, rooms, hourly/daily plans. |
| `availability`, `search` | `[start_at, end_at)` + buffer math, `room_blocks`, filters, `near-me` distance sort. |
| `bookings`, `payments`, `ledger`, `payouts` | Holds (`HELD`->`CONFIRMED`), idempotency, Razorpay/Mock, append-only owner ledger, payout runs. |
| `wallet`, `rewards`, `coupons`, `gift-cards`, `referrals` | Credit-only wallet, tier cashback, coupon limits, gift card purchase/redeem, referral credits. |
| `callbacks`, `chatbot`, `notifications` | Callback requests, read-only Gemini/Mock `ChatProvider` + confirmed callback tool, `JobQueue` (`jobs` table + `@nestjs/schedule`) email/reminder jobs. |
| `reviews`, `wishlist`, `collections`, `files` | Post-stay reviews, saved stays, recently viewed, collections, S3/local signed file uploads. |

---

## 3. Build Slices (Brief Section 11)

`S00` Governance & architecture · `S01` Monorepo scaffold, Supabase Postgres (`DATABASE_URL` + `DIRECT_URL` in `.env.example`, `btree_gist`), migrations, seed (no Docker/Redis) · `S02` Auth & roles · `S03` Properties, rooms, rates, photos, approval · `S04` Availability, search, near me · `S05` Booking (expire stale holds in same transaction before insert), payment, ledger, cancellation, `jobs` table + `@nestjs/schedule` hold-expiry behind `JobQueue` · `S06` Wallet, rewards, coupons, gift cards, referrals · `S07` Callbacks & notifications (`JobQueue` + `@nestjs/schedule` email/reminder jobs) · `S08` Chatbot backend · `S09` Reviews, saved stays, collections · `S10` Web foundation & home · `S11` Web search, detail, checkout · `S12` Web accounts & rewards pages · `S13` Web chat widget, callback modal, near me · `S14` Owner panel · `S15` Admin panel · `S16` Demo polish & E2E tests · `S17` Deploy Next.js & NestJS to Node-capable hosting (confirm with lead) pointing at Supabase.

---

## 4. Conflicts and Gaps (Do Not Resolve Without Lead/Accountant Approval)

1. **`room_blocks` vs `bookings` Overlap Gap (Propose S01 Fix):** Currently `bookings_no_overlap_excl` only covers `bookings`, so an owner `room_blocks` entry could race with a guest booking. **Proposed S01 fix:** Either unify owner blocks into `bookings` (with `status = 'BLOCKED'`) or maintain a shared `room_calendar_locks` table enforced by `EXCLUDE USING gist (room_id WITH =, lock_range WITH &&)` so PostgreSQL atomically rejects overlaps between bookings and manual blocks.
2. **Wallet & Gift Card Legal/Tax Check:** Credit-only wallet (cashback, refunds, gift cards) and gift card expiry/taxation (GST on purchase vs redemption, RBI prepaid instrument rules) require lawyer/accountant review.
3. **Reward Tiers & Gift Card Amounts Undecided:** `Silver`/`Gold`/`Platinum` thresholds, cashback percentages, and gift card denominations/expiry are placeholders in `admin_settings`.
4. **Chatbot Provider & Languages Undecided:** Exact Gemini model name, free-tier limits, and regional language support (English first vs Malayalam/Hindi) are unconfirmed.
5. **GST Tariff Rules & Cancellation Policy:** Exact GST slabs for hourly vs daily stays and post-cutoff refund/fee deductions need accountant/lead confirmation.
6. **Cleaning Buffer & Booking Completion:** Default `cleaning_buffer_minutes` and how `CONFIRMED` transitions to `COMPLETED`/`NO_SHOW` are unspecified.
7. **Unconfirmed UI Claims & Missing Assets:** `Let Get Home UI Design.pdf` contains unconfirmed claims (see [ui.md](docs/architecture/ui.md)); `docs/logo/letgethome-logo.png` and `docs/ui/` are referenced by v3 brief/prompts but not yet placed at those exact paths.
8. **Legacy Doc Conflicts:** `plan letgethome.pdf` and `prompts.pdf` conflict with `docs/LetGetHome Handoff Brief.md` (MongoDB vs PostgreSQL, Flutter/OTA/ML/staff/fractional ownership in Phase 1, wrong GBV math). Follow `LetGetHome Handoff Brief.md` (v3).
9. **Supabase Free Tier Inactivity Pause:** Supabase free-tier projects pause after inactivity, which will interrupt DB access and scheduled jobs during idle demo periods.
10. **Node-Capable Hosting Required:** `S17` requires hosting that runs persistent Node processes for Next.js and NestJS (including `@nestjs/schedule` cron); hosting provider must be confirmed with the lead.
