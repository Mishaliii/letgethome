# Let Get Home — Project Governance (`GEMINI.md`)

**Source of truth:** `docs/gemini-letgethome.pdf` (*Let Get Home: Handoff Brief*, 15 Dec 2026).
**Product:** OYO-style short-term stay platform (hourly and daily bookings only) with a Guest website, Owner panel, and Admin panel. No mobile app, staff app, or OTA channel manager in Phase 1.

---

## 1. Stack (Verified Dec 2026)

- **Web:** Next.js `16.x` (App Router), React `19.x`, TypeScript `5.x` (strict), Tailwind CSS `4.x`, `shadcn/ui` (`shadcn/cli v4`).
- **Backend:** Node.js `26` Active LTS, NestJS `12.x` (modular monolith), TypeScript `5.x` (strict). Clean documented REST API (for future Flutter mobile app).
- **Database & ORM:** PostgreSQL with Prisma ORM `7.x` (pinned to Prisma 7 stable, **NOT** Prisma 8 RC).
  - **Prisma 7 rules (follow current Prisma 7 docs):**
    - Native ESM (`"type": "module"` in `package.json`, `ESNext` + `bundler` in `tsconfig.json`).
    - `prisma.config.ts` at package root for schema path, migrations path, and `datasource.url` via `dotenv/config`.
    - `schema.prisma` omits `url` from `datasource db` and specifies a custom `generator client` `output` path.
    - Runtime queries use an explicit driver adapter (`@prisma/adapter-pg` + `pg.Pool`) passed to `new PrismaClient({ adapter })`.
    - Use Prisma Client Extensions (`prisma.$extends(...)`) instead of removed `$use()` middleware.
- **Queue & Cache:** Redis (`ioredis` `6.x`) + BullMQ `6.x` (`@nestjs/bullmq`) for emails and expiring unpaid holds.
- **Payments:** Razorpay (`razorpay` `2.9.x`, test mode: UPI & cards) behind a `MockPaymentProvider` interface so the demo runs without external credentials.
- **Storage:** S3-compatible object storage (Cloudflare R2 or AWS S3) with signed URLs behind a storage interface (local filesystem adapter allowed for demo).

---

## 2. Architecture Laws

- **Modular monolith:** One folder per domain module (`auth`, `users`, `owners`, `properties`, `rooms`, `rate-plans`, `availability`, `search`, `bookings`, `payments`, `ledger`, `payouts`, `reviews`, `admin`, `files`, `notifications`, `audit`).
- **Layering:** Thin controllers (HTTP/DTO validation only); services hold business logic; repositories hold all database access.
- **Module decoupling:** Modules communicate through domain events, never by calling another module's services directly.
- **Money:** Store and compute all monetary amounts as integer **paise** (`INR`), never floats.
- **Ledger:** Owner ledger is **append-only**. Corrections must be recorded as new reversal entries, never edits or deletes.
- **Idempotency:** Require idempotency keys on booking creation and all payment/refund webhooks.

---

## 3. Booking Laws

- **Unified time range:** Every booking (hourly or daily) is a `[start_at, end_at)` time range in one `bookings` table. Daily check-in/check-out times are configurable admin settings.
- **No double booking:** The database must reject overlapping bookings for the same room using a PostgreSQL `EXCLUDE USING gist` constraint (`btree_gist` on room + time range) in a **raw SQL migration** (Prisma schema cannot express exclusion constraints).
- **Cleaning buffer:** Enforce a configurable gap (in minutes) after each booking before the room can be sold again.
- **Expiring holds:** Unpaid bookings enter `HELD` status for a configurable window (default `10` minutes) and are released automatically by a BullMQ background job.
- **Admin settings:** GST rate, hold time, cleaning buffer, and commission percent are configurable admin settings, never hardcoded (exact GST tariff rules to be confirmed with the lead/accountant).

---

## 4. Folder Layout

```text
apps/
  web/        # Next.js App Router (Guest site, Owner panel, Admin panel)
  backend/    # NestJS modular monolith API & workers
packages/
  types/      # Shared TypeScript types, DTO contracts, constants
  ui/         # Shared UI primitives and Let Get Home design tokens
```

---

## 5. Testing

- **Backend:** Jest `30.x` and Supertest `7.x` (unit + integration tests, including double-booking exclusion and ledger/idempotency tests).
- **End-to-End:** Playwright `1.66.x` covering guest booking, owner, and admin flows.
- **Verification rule:** Every feature ships with tests. Run the relevant suite and show actual test output before marking any task done.

---

## 6. Code Rules

- **File size limit:** No file over **300 lines**. Split into focused modules/helpers before exceeding 300 lines.
- **Secrets & config:** Never commit secrets to git. Maintain `.env.example` documenting every required environment variable.

---

## 7. UI Rules

- **Reference layout & palette:** Follow the Realty Finder sample screens' layout, white background, generous free space, and orange + cream-gold palette closely, mapped to Let Get Home stay content per Section 3 of `docs/gemini-letgethome.pdf`.
- **Brand identity:** Use the Let Get Home orange from the logo (orange roof, black `LETGET`, orange `HOME`). Use the orange ribbon double-tick badge **only** for properties verified by an admin.
- **Media & responsiveness:** Mobile-first layout, large photos, and several scrollable photos per property.
- **Strict exclusions:**
  - Never reuse Realty Finder, OYO, or Voye names, logos, photos, or copy.
  - No Qatar, QAR, or Arabic content; no country or language switcher in Phase 1.
  - No lorem ipsum, no invented reviews, ratings, or statistics (render stars/reviews only when real completed-booking reviews exist).

---

## 8. Git

- `main` must always build and pass tests.
- Work on one short-lived branch per slice named `feat/<name>` (e.g., `feat/auth`, `feat/properties`, `feat/search`, `feat/booking`).
- Use small, focused commits. Merge into `main` and delete the branch once tests pass.

---

## 9. Method

- **Workflow:** Explore the codebase/docs -> Propose a plan -> Wait for user approval -> Implement one slice at a time.
- Ask immediately when requirements or context are missing; do not invent business rules.
