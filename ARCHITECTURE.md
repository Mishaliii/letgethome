# Let Get Home — System Architecture (`ARCHITECTURE.md`)

**Source of truth:** `docs/gemini-letgethome.pdf` (*Let Get Home: Handoff Brief*, 15 Dec 2026) and [GEMINI.md](file:///c:/Users/muham/OneDrive/Desktop/letgethome/GEMINI.md).
**Scope:** Phase 1 only — Guest Website, Owner Panel, and Admin Panel for hourly and daily short-term stays.

---

## 1. System Context & Container Diagrams

### Context Diagram

```mermaid
flowchart LR
    Guest["Guest (Web Browser)"]
    Owner["Property Owner (Web Browser)"]
    Admin["Platform Admin (Web Browser)"]

    Platform["Let Get Home Platform\n(Phase 1: Hourly & Daily Stays)"]

    Razorpay["Razorpay Test Mode / MockPaymentProvider\n(UPI & Cards)"]
    Storage["S3-Compatible Storage / Local Adapter\n(Photos & Verification Docs)"]
    Email["Email / SMTP Provider\n(OTP & Booking Notifications)"]

    Guest -->|Search, book, pay, cancel, review| Platform
    Owner -->|List stays, manage rates, view payouts| Platform
    Admin -->|Approve owners/stays, configure settings, run payouts| Platform

    Platform -->|Create orders, verify webhooks, refunds| Razorpay
    Platform -->|Signed upload/read URLs| Storage
    Platform -->|Send transactional emails| Email
```

### Container Diagram

```mermaid
flowchart TB
    subgraph Clients["Web Clients (Mobile-First)"]
        WebGuest["Guest Website"]
        WebOwner["Owner Panel"]
        WebAdmin["Admin Panel"]
    end

    subgraph AppWeb["apps/web — Next.js 16 (App Router, React 19, Tailwind 4, shadcn/ui)"]
        NextApp["SSR / Client App"]
    end

    subgraph AppBackend["apps/backend — NestJS 12 Modular Monolith (Node.js 26 LTS)"]
        API["REST API (/api/v1)\nThin Controllers + Services + Repositories"]
        EventBus["In-Process Domain Event Bus"]
        Workers["BullMQ 6 Workers\n(Hold Expiry, Email Notifications)"]
    end

    subgraph Data["Data & Infrastructure"]
        PG[("PostgreSQL\nPrisma 7 + @prisma/adapter-pg\nbtree_gist Exclusion Constraint")]
        Redis[("Redis (ioredis 6)\nBullMQ Queues & Cache")]
    end

    subgraph External["External / Pluggable Adapters"]
        Pay["PaymentProvider\n(MockPaymentProvider / Razorpay 2.9)"]
        Files["StorageProvider\n(Local / S3-Compatible)"]
        Mail["EmailProvider\n(SMTP / Console Mock)"]
    end

    WebGuest --> NextApp
    WebOwner --> NextApp
    WebAdmin --> NextApp

    NextApp -->|HTTPS JSON + JWT| API
    API <--> EventBus
    API -->|Enqueue jobs| Redis
    Workers -->|Consume jobs| Redis
    API -->|Prisma 7 Driver Adapter| PG
    Workers -->|Prisma 7 Driver Adapter| PG
    API --> Pay
    API --> Files
    Workers --> Mail
```

---

## 2. Backend Domain Modules (`apps/backend/src/modules/`)

Each module owns its controllers, services, repositories, and DTOs. Cross-module side effects use domain events—never direct service calls across module boundaries.

| Module | Ownership & Responsibilities |
| :--- | :--- |
| `auth` | Email/phone OTP (or email+password) login, token/session issuance, role guards (`GUEST`, `OWNER`, `ADMIN`). |
| `users` | User identity records, contact info, account active/suspended status. |
| `owners` | `owner_profiles` (`PENDING` / `APPROVED` / `SUSPENDED`), KYC metadata, payout bank details. |
| `properties` | Property CRUD, type (`HOTEL`, `VILLA`, `HOMESTAY`, `APARTMENT`), address/geo, status (`DRAFT`, `PENDING_REVIEW`, `ACTIVE`, `SUSPENDED`), `verified` flag. |
| `rooms` | Room entities per property, guest capacity, bed/bath metadata, room photos, active flag. |
| `rate-plans` | `HOURLY` (default slots `3h`/`6h`/`12h`, min hours) and `DAILY` rate plans, base price in integer paise (`INR`), active days. |
| `availability` | `[start_at, end_at)` availability evaluation, cleaning buffer enforcement, owner manual room block-outs (`room_blocks`). |
| `search` | Public stay search/filtering (city/area, hourly/daily, date/time/duration, guests, price, amenities, verified-only), sorting, featured collections. |
| `bookings` | Booking state machine (`HELD`, `CONFIRMED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`), idempotent creation, GST/fee snapshot, cancellation checks, post-booking ID recording. |
| `payments` | `PaymentProvider` interface (`MockPaymentProvider` + Razorpay test mode), payment orders, signature verification, idempotent webhook handling, refunds. |
| `ledger` | Append-only `ledger_entries` (gross credit, commission debit, GST/tax, cancellation reversal, payout debit). No updates or deletes. |
| `payouts` | Admin-triggered payout batches, owner net balance aggregation, downloadable payout statements. |
| `reviews` | Guest ratings and reviews—strictly restricted to `COMPLETED` bookings. |
| `admin` | Owner/property approval actions, manual booking/overrides, cities/areas, amenities, coupons, content banners, and `admin_settings`. |
| `files` | `StorageProvider` interface (S3/R2 signed URLs + local filesystem adapter) for photos and verification documents. |
| `notifications` | BullMQ-backed email notifications (OTP, booking confirmed, hold expired, cancelled, owner/property approval). |
| `audit` | Immutable `audit_logs` for admin approvals, setting changes, manual bookings, and payout runs. |

---

## 3. PostgreSQL Data Model

All monetary columns use `INTEGER` or `BIGINT` in **paise** (`INR`). All timestamps use `TIMESTAMPTZ`.

### Core Tables, Key Columns, Relations & Indexes

- **`users`**: `id (UUID PK)`, `email (UNIQUE)`, `phone (UNIQUE, NULLABLE)`, `password_hash (NULLABLE)`, `name`, `role (ENUM: GUEST, OWNER, ADMIN)`, `is_active`, `created_at`, `updated_at`.
- **`owner_profiles`**: `id (UUID PK)`, `user_id (FK -> users.id, UNIQUE)`, `business_name`, `status (ENUM: PENDING, APPROVED, SUSPENDED)`, `bank_account_json`, `approved_by (FK -> users.id, NULLABLE)`, `approved_at`, `created_at`.
- **`cities`** & **`areas`**:
  - `cities`: `id (UUID PK)`, `name`, `slug (UNIQUE)`, `is_active`.
  - `areas`: `id (UUID PK)`, `city_id (FK -> cities.id)`, `name`, `slug`, `UNIQUE(city_id, slug)`.
- **`properties`**: `id (UUID PK)`, `owner_id (FK -> owner_profiles.id)`, `reference_code (UNIQUE)`, `name`, `type (ENUM: HOTEL, VILLA, HOMESTAY, APARTMENT)`, `description`, `address_line`, `area_id (FK -> areas.id)`, `city_id (FK -> cities.id)`, `lat`, `lng`, `status (ENUM: DRAFT, PENDING_REVIEW, ACTIVE, SUSPENDED)`, `verified (BOOLEAN DEFAULT false)`, `created_at`, `updated_at`.
  - Index: `(city_id, status, verified)`, `(owner_id)`.
- **`amenities`** & **`property_amenities`**:
  - `amenities`: `id (UUID PK)`, `code (UNIQUE)`, `label`, `icon`.
  - `property_amenities`: `property_id (FK -> properties.id)`, `amenity_id (FK -> amenities.id)`, `PRIMARY KEY (property_id, amenity_id)`.
- **`rooms`**: `id (UUID PK)`, `property_id (FK -> properties.id)`, `name`, `room_type`, `max_guests (INT)`, `bed_summary`, `bath_summary`, `is_active (BOOLEAN)`, `created_at`.
  - Index: `(property_id, is_active)`.
- **`property_photos`** & **`room_photos`**: `id (UUID PK)`, `property_id / room_id (FK)`, `storage_key`, `url`, `sort_order (INT)`.
- **`rate_plans`**: `id (UUID PK)`, `room_id (FK -> rooms.id)`, `type (ENUM: HOURLY, DAILY)`, `slot_hours (INT NULLABLE — e.g. 3, 6, 12)`, `min_hours (INT NULLABLE)`, `price_paise (INT)`, `active_days (INT[] — 0..6)`, `is_active (BOOLEAN)`.
  - Index: `(room_id, type, is_active)`.
- **`room_blocks`** (Owner manual block-outs): `id (UUID PK)`, `room_id (FK -> rooms.id)`, `start_at (TIMESTAMPTZ)`, `end_at (TIMESTAMPTZ)`, `reason`, `created_by (FK -> users.id)`.
  - Index: `(room_id, start_at, end_at)`.
- **`bookings`**:
  - `id (UUID PK)`, `reference_code (UNIQUE)`, `guest_id (FK -> users.id)`, `room_id (FK -> rooms.id)`, `rate_plan_id (FK -> rate_plans.id)`, `booking_type (ENUM: HOURLY, DAILY)`, `status (ENUM: HELD, CONFIRMED, CANCELLED, COMPLETED, NO_SHOW)`.
  - `start_at (TIMESTAMPTZ)`, `end_at (TIMESTAMPTZ)`, `buffer_end_at (TIMESTAMPTZ)` — where `buffer_end_at = end_at + cleaning_buffer_minutes`.
  - `stay_range (TSTZRANGE GENERATED ALWAYS AS (tstzrange(start_at, buffer_end_at, '[)')) STORED)`.
  - `base_amount_paise (INT)`, `discount_paise (INT DEFAULT 0)`, `gst_paise (INT)`, `total_amount_paise (INT)`, `commission_paise (INT)`, `coupon_id (FK -> coupons.id, NULLABLE)`.
  - `hold_expires_at (TIMESTAMPTZ NULLABLE)`, `guest_id_type (NULLABLE)`, `guest_id_number (NULLABLE — recorded only after booking)`.
  - `created_at`, `updated_at`.
  - **Double-Booking Exclusion Constraint (Raw SQL Migration):**
    ```sql
    CREATE EXTENSION IF NOT EXISTS btree_gist;

    ALTER TABLE bookings
      ADD CONSTRAINT bookings_no_overlap_excl
      EXCLUDE USING gist (
        room_id WITH =,
        stay_range WITH &&
      )
      WHERE (status IN ('HELD', 'CONFIRMED'));
    ```
    *Note:* Using `stay_range = [start_at, buffer_end_at)` in the GiST exclusion constraint atomically prevents overlapping bookings **and** enforces the post-stay cleaning buffer at the database level.
  - Indexes: `(guest_id, created_at DESC)`, `(status, hold_expires_at)`.
- **`idempotency_keys`**: `key (TEXT PK)`, `scope (TEXT)`, `request_hash (TEXT)`, `response_status (INT)`, `response_body (JSONB)`, `created_at (TIMESTAMPTZ)`.
- **`payments`** & **`refunds`**:
  - `payments`: `id (UUID PK)`, `booking_id (FK -> bookings.id)`, `provider (TEXT: MOCK, RAZORPAY)`, `provider_order_id (UNIQUE)`, `provider_payment_id (UNIQUE NULLABLE)`, `amount_paise (INT)`, `status (ENUM: CREATED, CAPTURED, FAILED)`, `raw_payload (JSONB)`, `created_at`.
  - `refunds`: `id (UUID PK)`, `payment_id (FK -> payments.id)`, `booking_id (FK -> bookings.id)`, `provider_refund_id (UNIQUE NULLABLE)`, `amount_paise (INT)`, `status (ENUM: PENDING, PROCESSED, FAILED)`, `reason`, `created_at`.
- **`ledger_entries`** (Append-Only): `id (UUID PK)`, `owner_id (FK -> owner_profiles.id)`, `booking_id (FK -> bookings.id NULLABLE)`, `payout_id (FK -> payouts.id NULLABLE)`, `entry_type (ENUM: BOOKING_CREDIT, COMMISSION_DEBIT, GST_DEBIT, CANCELLATION_REVERSAL, PAYOUT_DEBIT, ADJUSTMENT)`, `amount_paise (BIGINT — signed: + credit, - debit)`, `description`, `created_at (TIMESTAMPTZ)`.
  - Index: `(owner_id, created_at DESC)`.
- **`payouts`** & **`payout_items`**:
  - `payouts`: `id (UUID PK)`, `owner_id (FK -> owner_profiles.id)`, `total_paise (BIGINT)`, `status (ENUM: PENDING, PAID, FAILED)`, `reference_no`, `created_by (FK -> users.id)`, `paid_at`, `created_at`.
  - `payout_items`: `id (UUID PK)`, `payout_id (FK -> payouts.id)`, `ledger_entry_id (FK -> ledger_entries.id)`.
- **`documents`**: `id (UUID PK)`, `owner_id (FK -> owner_profiles.id)`, `property_id (FK -> properties.id NULLABLE)`, `doc_type`, `storage_key`, `status (ENUM: PENDING, VERIFIED, REJECTED)`, `created_at`.
- **`reviews`**: `id (UUID PK)`, `booking_id (FK -> bookings.id UNIQUE)`, `property_id (FK -> properties.id)`, `guest_id (FK -> users.id)`, `rating (SMALLINT 1..5)`, `comment`, `created_at`.
- **`coupons`** & **`content_banners`**:
  - `coupons`: `id (UUID PK)`, `code (UNIQUE)`, `discount_type (PERCENT, FLAT_PAISE)`, `value (INT)`, `valid_from`, `valid_to`, `is_active`.
  - `content_banners`: `id (UUID PK)`, `title`, `subtitle`, `image_key`, `target_url`, `sort_order`, `is_active`.
- **`admin_settings`**: `key (TEXT PK)`, `value (JSONB)`, `updated_by (FK -> users.id)`, `updated_at`.
  - Keys: `gst_rate_bps`, `hold_window_minutes` (default `10`), `cleaning_buffer_minutes`, `commission_bps` (default `1500` = 15%), `daily_checkin_time`, `daily_checkout_time`.
- **`audit_logs`**: `id (UUID PK)`, `actor_id (FK -> users.id NULLABLE)`, `action`, `entity_type`, `entity_id`, `metadata (JSONB)`, `created_at`.

---

## 4. Core Sequence Flows

### 4.1 Owner Signup & Approval

```mermaid
sequenceDiagram
    actor Owner
    participant Auth as Auth/Owners Module
    participant Files as Files Module
    actor Admin
    participant Notif as Notifications Worker

    Owner->>Auth: Register / Verify OTP (role=OWNER)
    Auth-->>Owner: Session + owner_profile (PENDING)
    Owner->>Files: Upload KYC/business documents (signed URL)
    Admin->>Auth: Review owner + docs -> Approve
    Auth->>Auth: Update owner_profile = APPROVED + AuditLog
    Auth-->>Notif: Emit OwnerApproved event
    Notif-->>Owner: Send approval email
```

### 4.2 Property Approval

```mermaid
sequenceDiagram
    actor Owner
    participant Prop as Properties Module
    participant Files as Files Module
    actor Admin
    participant Notif as Notifications Worker

    Owner->>Prop: Create property (DRAFT) + rooms + rate plans
    Owner->>Files: Upload photos & property verification docs
    Owner->>Prop: Submit for review (PENDING_REVIEW)
    Admin->>Prop: Inspect details & verification docs -> Approve
    Prop->>Prop: Set status=ACTIVE, verified=true + AuditLog
    Prop-->>Notif: Emit PropertyApproved event
    Notif-->>Owner: Send property live email
```

### 4.3 Hourly Booking with Payment

```mermaid
sequenceDiagram
    actor Guest
    participant Book as Bookings Module
    participant PG as PostgreSQL (GiST)
    participant Queue as BullMQ (Hold Expiry)
    participant Pay as Payments Module
    participant Ledger as Ledger Module

    Guest->>Book: POST /bookings (Idempotency-Key, HOURLY, start_at, slot=3h)
    Book->>PG: INSERT bookings (status=HELD, stay_range=[start, end+buffer))
    PG-->>Book: OK (or 23P01 exclusion violation -> 409 Conflict)
    Book->>Queue: Schedule hold-expiry job (delay = hold_window_minutes)
    Book->>Pay: Create payment order (Mock / Razorpay test)
    Pay-->>Guest: Return order_id + checkout params
    Guest->>Pay: Complete payment -> Webhook / verify
    Pay->>Book: Confirm payment (idempotent)
    Book->>PG: UPDATE status = CONFIRMED
    Book-->>Ledger: Emit BookingConfirmed event
    Ledger->>PG: INSERT BOOKING_CREDIT & COMMISSION_DEBIT (append-only)
```

### 4.4 Daily Booking with Payment

```mermaid
sequenceDiagram
    actor Guest
    participant Book as Bookings Module
    participant AdminCfg as Admin Settings
    participant PG as PostgreSQL (GiST)
    participant Pay as Payments Module
    participant Ledger as Ledger Module

    Guest->>Book: POST /bookings (Idempotency-Key, DAILY, check_in_date, nights)
    Book->>AdminCfg: Read daily_checkin_time, daily_checkout_time, buffer, GST
    Book->>Book: Compute [check_in 12:00, check_out 11:00) + buffer_end_at
    Book->>PG: INSERT bookings (status=HELD, stay_range)
    Book->>Pay: Create payment order
    Guest->>Pay: Pay via Razorpay test / MockPaymentProvider
    Pay->>Book: Payment captured -> status=CONFIRMED
    Book-->>Ledger: Emit BookingConfirmed -> append-only entries
```

### 4.5 Unpaid Hold Expiry

```mermaid
sequenceDiagram
    participant Queue as BullMQ HoldExpiryWorker
    participant Book as Bookings Module
    participant PG as PostgreSQL

    Queue->>Book: Trigger hold-expiry job (booking_id)
    Book->>PG: SELECT booking WHERE id = booking_id
    alt status == HELD and now() >= hold_expires_at
        Book->>PG: UPDATE status = CANCELLED (reason=HOLD_EXPIRED)
        Note over PG: GiST exclusion WHERE (status IN ('HELD','CONFIRMED')) releases slot immediately
    else status == CONFIRMED or CANCELLED
        Book-->>Queue: No-op (idempotent)
    end
```

### 4.6 Cancellation with Refund

```mermaid
sequenceDiagram
    actor Guest
    participant Book as Bookings Module
    participant Pay as Payments Module
    participant Ledger as Ledger Module
    participant PG as PostgreSQL

    Guest->>Book: POST /bookings/:id/cancel (Idempotency-Key)
    Book->>Book: Check cancellation policy window (hourly vs daily)
    Book->>PG: UPDATE booking status = CANCELLED
    Book-->>Pay: Emit BookingCancelled (refund_paise)
    Pay->>Pay: Trigger Mock / Razorpay refund + record refunds row
    Book-->>Ledger: Emit BookingCancelled
    Ledger->>PG: INSERT CANCELLATION_REVERSAL entries (append-only)
```

### 4.7 Payout Run

```mermaid
sequenceDiagram
    actor Admin
    participant PayOut as Payouts Module
    participant Ledger as Ledger Module
    participant PG as PostgreSQL
    participant Notif as Notifications Worker

    Admin->>PayOut: POST /admin/payouts/run (owner_id or batch)
    PayOut->>Ledger: Sum settled unpaid ledger_entries for owner
    PayOut->>PG: INSERT payouts (PENDING -> PAID) + payout_items
    PayOut->>Ledger: INSERT PAYOUT_DEBIT (-total_paise, append-only)
    PayOut-->>Notif: Emit PayoutCompleted event
    Notif-->>Admin: AuditLog recorded; Owner emailed statement
```

---

## 5. Availability Rules & Worked Examples

### Rules
1. **Unified Time Range:** Every booking occupies `[start_at, end_at)` in `TIMESTAMPTZ` (converted/displayed in `Asia/Kolkata` for Kerala/India stays).
2. **Hourly Bookings:** `start_at` is the guest-selected check-in timestamp; `end_at = start_at + slot_hours` (defaults: `3h`, `6h`, `12h`, or configured `min_hours`).
3. **Daily Bookings:** `start_at` combines `check_in_date` + `admin_settings.daily_checkin_time` (e.g., `12:00`); `end_at` combines `check_out_date` + `admin_settings.daily_checkout_time` (e.g., `11:00`).
4. **Cleaning Buffer:** `buffer_end_at = end_at + admin_settings.cleaning_buffer_minutes`. A room is unavailable during `stay_range = [start_at, buffer_end_at)`. A new booking `[new_start, new_end + buffer)` is valid only if it does not overlap any `HELD`/`CONFIRMED` `stay_range` or `room_blocks`.

### Worked Examples (Assume `cleaning_buffer_minutes = 60`, `daily_checkin_time = 12:00`, `daily_checkout_time = 11:00`)

1. **Same-Day Hourly + Buffer:**
   - Booking A (3h hourly): `20 Dec 10:00` to `20 Dec 13:00`. `stay_range = [10:00, 14:00)`.
   - Guest requests Booking B (3h hourly) at `20 Dec 13:30`: **Rejected** (overlaps `14:00` buffer).
   - Guest requests Booking B (3h hourly) at `20 Dec 14:00`: **Allowed** (`[14:00, 18:00)` touches `[10:00, 14:00)` without overlapping).

2. **Daily Booking Followed by Afternoon Hourly Slot:**
   - Booking A (2-night daily, 18 Dec–20 Dec): `18 Dec 12:00` to `20 Dec 11:00`. `stay_range = [18 Dec 12:00, 20 Dec 12:00)`.
   - Guest requests Booking B (3h hourly) starting `20 Dec 12:00`: **Allowed** (cleaning completes at `12:00`).

3. **Overnight Hourly Booking Crossing Midnight:**
   - Booking A (12h hourly): `20 Dec 20:00` to `21 Dec 08:00`.
   - With 60-min buffer: `stay_range = [20 Dec 20:00, 21 Dec 09:00)`.
   - Effect on `20 Dec` daily booking (`20 Dec 12:00` to `21 Dec 11:00`): **Blocked** (overlaps `20 Dec 20:00–21 Dec 09:00`).
   - Effect on `21 Dec` morning 3h hourly (`21 Dec 08:30–11:30`): **Rejected** (overlaps buffer ending `09:00`).
   - Next valid `21 Dec` booking: `21 Dec 09:00` (hourly) or `21 Dec 12:00` (daily).

---

## 6. UI & Frontend Reference (`apps/web`)

### Layout & Visual Mapping (`Let Get Home UI Design.pdf` + Brief Section 3 + `GEMINI.md`)
- **Theme & Colours:** Clean white `#FFFFFF` canvas, generous whitespace, strong Let Get Home orange (from the logo: black `LETGET`, orange `HOME`, orange roof) for primary CTAs, active toggles, and `HOURLY`/`DAILY` tags; soft cream-gold band for the *"Explore stays by what you need"* section; light grey footer; dark grey body text.
- **Verified Badge:** Use the orange ribbon double-tick badge **only** when `property.verified === true` (admin-verified).
- **Pages & Layout:**
  - **Home:** Header (logo, `Stays`, `Hourly`, `Daily`, `Collections`, `List your property`, city picker, `Sign in`), Hero with overlapping search bar (`Hourly`/`Daily` toggle, city/area, date, check-in time/duration, guests, orange search button), 6-item trust strip, `Featured stays` (3×2 grid on desktop, stacked on mobile), destination banner carousel, cream-gold `Explore stays` tabs, `Popular in Kerala` carousel (`Save` + `Details`), `Our cities` pills, `Own a property?` CTA band, footer.
  - **Search Results:** Top sticky search bar, filter sidebar (price range, property type, amenities, verified-only), horizontal result cards with large photos, `HOURLY`/`DAILY` badge, `Save`, `Book now`, pagination, `Stays nearby`.
  - **Property Detail:** Breadcrumb, title, location, `Verified` badge, `reference_code`, large photo gallery with scrollable thumbnails, sticky booking card (`Hourly`/`Daily`, date, time, duration, guests, price breakdown before taxes, `Book now`), facts table, amenities grid, `About this stay`, `Rooms and rates` selector, `Guest reviews` (empty state if none), `Policies`, `Similar stays nearby`.
- **Strict Exclusions:** Zero Realty Finder, OYO, or Voye branding/copy/photos; no Qatar/QAR/Arabic; no country/language switcher; no lorem ipsum; no invented star ratings or review counts.

### Unconfirmed Claims Flagged from `Let Get Home UI Design.pdf`
Do **not** ship these as guaranteed product claims or hardcoded copy until confirmed by the lead:
1. `"Self check-in available"` (Page 4, Harbour View Room).
2. `"Breakfast"` and `"Tea and coffee"` amenity/filter items (Pages 1, 4, 6).
3. `"Couple friendly"`, `"Business stays"`, `"Pool stays"`, `"Near the beach"` collection/filter tags (Pages 2, 3) — require confirmed property/amenity tagging rules.
4. `"Help when you need it"` / `"24x7 support"` trust point (Pages 1, 10) — Brief requires claiming only what the product actually provides.
5. Hardcoded `"12:00 PM"` check-in / `"11:00 AM"` check-out (Page 6) — must read from `admin_settings`.
6. Sample cancellation policy text (`2 hours` hourly / `24 hours` daily on Page 7) — explicitly marked *"Sample policy text, to be confirmed by Let Get Home"*.
7. Embedded `"Map"` block (Page 7) — Brief Section 8 marks map integration as *"map later"*.

---

## 7. REST API Outline (`/api/v1`)

> **OpenAPI Note:** Configure `@nestjs/swagger` in `apps/backend` to serve interactive docs at `/api/docs` and export `openapi.json` so the future Flutter mobile app developer has a typed contract.

| Domain | Method & Path | Roles | Notes |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/logout` | `PUBLIC` | Email/phone OTP login |
| **Users** | `GET /users/me`, `PATCH /users/me` | `GUEST, OWNER, ADMIN` | Profile |
| **Search** | `GET /search/stays`, `GET /properties/:id` | `PUBLIC` | Filters, availability check |
| **Properties** | `GET /properties/:id/availability` | `PUBLIC` | Hourly slots & daily ranges |
| **Bookings** | `POST /bookings` | `GUEST` | Requires `Idempotency-Key` |
| **Bookings** | `GET /bookings/me`, `GET /bookings/:id`, `POST /bookings/:id/cancel` | `GUEST` | Cancel requires `Idempotency-Key` |
| **Payments** | `POST /payments/orders`, `POST /payments/webhook` | `GUEST` / `PUBLIC (Signed)` | Webhook requires `Idempotency-Key` / event ID |
| **Reviews** | `POST /bookings/:id/reviews` | `GUEST` | Only when `COMPLETED` |
| **Owner** | `POST /owner/profile`, `GET /owner/profile` | `OWNER` | Onboarding & status |
| **Owner** | `CRUD /owner/properties`, `/owner/rooms`, `/owner/rate-plans`, `/owner/blocks` | `OWNER` | Manage inventory & manual blocks |
| **Owner** | `GET /owner/bookings`, `GET /owner/ledger`, `GET /owner/payouts` | `OWNER` | Bookings & statements |
| **Files** | `POST /files/upload-url` | `OWNER, ADMIN` | Signed URL / local upload |
| **Admin** | `GET/PATCH /admin/owners/:id`, `GET/PATCH /admin/properties/:id` | `ADMIN` | Approve / suspend / verify |
| **Admin** | `GET/POST /admin/bookings`, `POST /admin/bookings/:id/refund` | `ADMIN` | Manual booking & refunds |
| **Admin** | `POST /admin/payouts/run`, `GET /admin/payouts` | `ADMIN` | Payout batches |
| **Admin** | `CRUD /admin/cities`, `/admin/amenities`, `/admin/coupons`, `/admin/banners` | `ADMIN` | Reference & CMS data |
| **Admin** | `GET/PUT /admin/settings`, `GET /admin/audit-logs` | `ADMIN` | GST, buffer, hold, commission |

---

## 8. Build Slices (Order from Brief Section 11)

0. Governance files (`GEMINI.md`, `ARCHITECTURE.md`).
1. Monorepo scaffold (`apps/web`, `apps/backend`, `packages/types`, `packages/ui`), PostgreSQL + Prisma 7 setup, raw SQL `btree_gist` migration, seed.
2. Auth and roles (`GUEST`, `OWNER`, `ADMIN`).
3. Properties, rooms, rate plans (owner side) and admin approval.
4. Availability and search engine (hourly and daily).
5. Booking, hold expiry worker, payment (`MockPaymentProvider` then Razorpay test), cancellation/refund, append-only ledger.
6. Guest website pages.
7. Owner panel.
8. Admin panel.
9. Demo data, placeholder photos, polish, Playwright E2E tests.
10. Deploy demo, show lead.

---

## 9. Conflicts and Gaps

1. **Database & Multi-Tenancy (`prompts.pdf` vs `gemini-letgethome.pdf`):** `prompts.pdf` specifies MongoDB Atlas, Prisma `$use` middleware, and `tenantId` row-level multi-tenancy; `gemini-letgethome.pdf` mandates PostgreSQL, Prisma 7 (Driver Adapter + Client Extensions), and single-brand Phase 1.
2. **Phase 1 Scope (`plan letgethome.pdf` & `prompts.pdf` vs `gemini-letgethome.pdf`):** Older docs require Flutter apps, two-way OTA channel manager, staff ops app, ML dynamic pricing, fractional ownership, and UAE/GCC expansion. Brief excludes all of these from Phase 1.
3. **Auth & Payment Providers (`prompts.pdf` vs `gemini-letgethome.pdf`):** `prompts.pdf` specifies Clerk/Auth0 and Razorpay + Stripe; Brief uses OTP/password auth and Razorpay test mode behind `MockPaymentProvider` only.
4. **GST Tariff Rules (Gap):** Brief notes GST rate is an admin setting, but exact Indian hotel/stay GST slab rules (e.g., whether rate depends on tariff threshold or flat rate, and hourly vs daily treatment) are unconfirmed and require lead/accountant input.
5. **Cancellation & Refund Policy (Gap):** Brief Section 13 defaults to free cancellation until 24h before daily start and 2h before hourly start, while `Let Get Home UI Design.pdf` marks it *"Sample policy text, to be confirmed"*. Refund percentage after cutoff and Razorpay fee deduction rules are unspecified.
6. **Cleaning Buffer & Daily Check-In/Out Defaults (Gap):** Brief requires configurable cleaning buffer and daily check-in/out times, but no default minute value for cleaning buffer is specified (UI PDF shows 12:00 PM / 11:00 AM as sample times).
7. **Hourly Slot Overlap / Custom Hours (Gap):** Brief mentions `min_hours` and default slots `3h, 6h, 12h`; whether guests can pick arbitrary durations above `min_hours` or only fixed slots is open.
8. **Guest ID Check & Check-In Completion (Gap):** How a `CONFIRMED` booking transitions to `COMPLETED` or `NO_SHOW` (automatic after `end_at` vs owner/admin check-in action) is not defined.
9. **UI Unconfirmed Copy (Gap):** `Let Get Home UI Design.pdf` includes unconfirmed features (`Self check-in`, `Breakfast`, `Tea and coffee`, `Couple friendly`, `Help when you need it`, `Map`) that conflict with the Brief's rule to claim only real, confirmed features.
