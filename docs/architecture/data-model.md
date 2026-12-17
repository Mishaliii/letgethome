# Let Get Home — PostgreSQL Data Model

Back to [ARCHITECTURE.md](../../ARCHITECTURE.md). All money columns use `INTEGER` or `BIGINT` in **paise** (`INR`). All timestamps use `TIMESTAMPTZ`. Connects to Supabase PostgreSQL via `DATABASE_URL` (pooled) for runtime and `DIRECT_URL` for Prisma migrations, with `btree_gist` enabled.

---

## 1. Identity, Owners & Geography

- **`users`**: `id (UUID PK)`, `email (UNIQUE)`, `phone (UNIQUE NULLABLE)`, `password_hash (NULLABLE)`, `name`, `role (ENUM: GUEST, OWNER, ADMIN)`, `referral_code (UNIQUE)`, `is_active`, `created_at`, `updated_at`.
- **`owner_profiles`**: `id (UUID PK)`, `user_id (FK -> users.id UNIQUE)`, `business_name`, `status (ENUM: PENDING, APPROVED, SUSPENDED)`, `bank_account_json`, `approved_by (FK -> users.id NULLABLE)`, `approved_at`, `created_at`.
- **`documents`**: `id (UUID PK)`, `owner_id (FK -> owner_profiles.id)`, `property_id (FK -> properties.id NULLABLE)`, `doc_type`, `storage_key`, `status (ENUM: PENDING, VERIFIED, REJECTED)`, `created_at`.
- **`cities`**: `id (UUID PK)`, `name`, `slug (UNIQUE)`, `is_active`.
- **`areas`**: `id (UUID PK)`, `city_id (FK -> cities.id)`, `name`, `slug`, `UNIQUE(city_id, slug)`.

---

## 2. Properties, Rooms, Rates & Availability

- **`properties`**: `id (UUID PK)`, `owner_id (FK -> owner_profiles.id)`, `reference_code (UNIQUE)`, `name`, `type (ENUM: HOTEL, VILLA, HOMESTAY, APARTMENT)`, `description`, `address_line`, `area_id (FK -> areas.id)`, `city_id (FK -> cities.id)`, `lat`, `lng`, `status (ENUM: DRAFT, PENDING_REVIEW, ACTIVE, SUSPENDED)`, `verified (BOOLEAN DEFAULT false)`, `created_at`, `updated_at`. Indexes: `(city_id, status, verified)`, `(owner_id)`.
- **`amenities`** & **`property_amenities`**: `amenities(id, code UNIQUE, label, icon)`; `property_amenities(property_id, amenity_id, PK)`.
- **`rooms`**: `id (UUID PK)`, `property_id (FK -> properties.id)`, `name`, `room_type`, `max_guests (INT)`, `bed_summary`, `bath_summary`, `is_active`, `created_at`. Index: `(property_id, is_active)`.
- **`property_photos`** & **`room_photos`**: `id (UUID PK)`, `property_id / room_id (FK)`, `storage_key`, `url`, `sort_order (INT)`.
- **`rate_plans`**: `id (UUID PK)`, `room_id (FK -> rooms.id)`, `type (ENUM: HOURLY, DAILY)`, `slot_hours (INT NULLABLE)`, `min_hours (INT NULLABLE)`, `price_paise (INT)`, `active_days (INT[])`, `is_active`. Index: `(room_id, type, is_active)`.
- **`room_blocks`**: `id (UUID PK)`, `room_id (FK -> rooms.id)`, `start_at (TIMESTAMPTZ)`, `end_at (TIMESTAMPTZ)`, `reason`, `created_by (FK -> users.id)`. Index: `(room_id, start_at, end_at)`. *(See Conflicts & Gaps in `ARCHITECTURE.md` for unifying with `bookings` exclusion constraint in S01.)*

---

## 3. Bookings, Payments & Owner Ledger

- **`bookings`**: `id (UUID PK)`, `reference_code (UNIQUE)`, `guest_id (FK -> users.id)`, `room_id (FK -> rooms.id)`, `rate_plan_id (FK -> rate_plans.id)`, `booking_type (ENUM: HOURLY, DAILY)`, `status (ENUM: HELD, CONFIRMED, CANCELLED, COMPLETED, NO_SHOW)`, `start_at`, `end_at`, `buffer_end_at`, `stay_range (TSTZRANGE GENERATED ALWAYS AS (tstzrange(start_at, buffer_end_at, '[)')) STORED)`, `base_amount_paise`, `discount_paise`, `wallet_used_paise`, `gst_paise`, `total_amount_paise`, `commission_paise`, `coupon_id (FK NULLABLE)`, `hold_expires_at`, `guest_id_type`, `guest_id_number`, `created_at`, `updated_at`.
  - **Exclusion Constraint (Raw SQL Migration):**
    ```sql
    CREATE EXTENSION IF NOT EXISTS btree_gist;
    ALTER TABLE bookings
      ADD CONSTRAINT bookings_no_overlap_excl
      EXCLUDE USING gist (room_id WITH =, stay_range WITH &&)
      WHERE (status IN ('HELD', 'CONFIRMED'));
    ```
  - Indexes: `(guest_id, created_at DESC)`, `(status, hold_expires_at)`.
- **`idempotency_keys`**: `key (TEXT PK)`, `scope`, `request_hash`, `response_status (INT)`, `response_body (JSONB)`, `created_at`.
- **`payments`** & **`refunds`**: `payments(id, booking_id, provider, provider_order_id UNIQUE, provider_payment_id UNIQUE, amount_paise, status, raw_payload, created_at)`; `refunds(id, payment_id, booking_id, provider_refund_id UNIQUE, amount_paise, status, reason, created_at)`.
- **`ledger_entries`** (Append-Only): `id (UUID PK)`, `owner_id (FK -> owner_profiles.id)`, `booking_id (FK NULLABLE)`, `payout_id (FK NULLABLE)`, `entry_type (ENUM: BOOKING_CREDIT, COMMISSION_DEBIT, GST_DEBIT, CANCELLATION_REVERSAL, PAYOUT_DEBIT, ADJUSTMENT)`, `amount_paise (BIGINT)`, `description`, `created_at`. Index: `(owner_id, created_at DESC)`.
- **`payouts`** & **`payout_items`**: `payouts(id, owner_id, total_paise, status, reference_no, created_by, paid_at, created_at)`; `payout_items(id, payout_id, ledger_entry_id)`.

---

## 4. Wallet, Rewards, Coupons, Gift Cards & Referrals

- **`wallets`**: `id (UUID PK)`, `user_id (FK -> users.id UNIQUE)`, `balance_paise (BIGINT DEFAULT 0 CHECK (balance_paise >= 0))`, `updated_at`. *(Credit-only: no cash top-up, no withdrawal.)*
- **`wallet_ledger`** (Append-Only): `id (UUID PK)`, `wallet_id (FK -> wallets.id)`, `entry_type (ENUM: CASHBACK_CREDIT, REFUND_CREDIT, GIFT_CARD_REDEEM, REFERRAL_CREDIT, BOOKING_DEBIT, REVERSAL)`, `amount_paise (BIGINT)`, `reference_type`, `reference_id (UUID)`, `description`, `created_at`. Index: `(wallet_id, created_at DESC)`.
- **`coupons`**: `id (UUID PK)`, `code (UNIQUE)`, `discount_type (ENUM: PERCENT, FLAT_PAISE)`, `value (INT)`, `max_discount_paise (INT NULLABLE)`, `min_booking_paise (INT DEFAULT 0)`, `max_uses (INT NULLABLE)`, `per_user_limit (INT DEFAULT 1)`, `used_count (INT DEFAULT 0)`, `valid_from`, `valid_to`, `is_active`.
- **`coupon_redemptions`**: `id (UUID PK)`, `coupon_id (FK -> coupons.id)`, `user_id (FK -> users.id)`, `booking_id (FK -> bookings.id UNIQUE)`, `discount_paise (INT)`, `created_at`. Index: `(coupon_id, user_id)`.
- **`gift_cards`**: `id (UUID PK)`, `code (UNIQUE)`, `amount_paise (INT)`, `purchaser_id (FK -> users.id)`, `recipient_email`, `payment_id (FK -> payments.id NULLABLE)`, `status (ENUM: PENDING_PAYMENT, ACTIVE, REDEEMED, EXPIRED, CANCELLED)`, `redeemed_by (FK -> users.id NULLABLE)`, `redeemed_at`, `expires_at`, `created_at`.
- **`referrals`**: `id (UUID PK)`, `referrer_id (FK -> users.id)`, `referee_id (FK -> users.id UNIQUE)`, `status (ENUM: PENDING, QUALIFIED, CREDITED)`, `reward_paise (INT)`, `credited_at`, `created_at`.

---

## 5. Chatbot, Callbacks, Social & Admin Config

- **`callbacks`**: `id (UUID PK)`, `user_id (FK -> users.id NULLABLE)`, `name`, `phone`, `city`, `topic`, `source (ENUM: HOME_FORM, FOOTER, CHATBOT)`, `status (ENUM: NEW, CONTACTED, CLOSED)`, `notes`, `created_at`.
- **`chat_sessions`** & **`chat_messages`**:
  - `chat_sessions`: `id (UUID PK)`, `user_id (FK -> users.id NULLABLE)`, `guest_token`, `created_at`, `updated_at`.
  - `chat_messages`: `id (UUID PK)`, `session_id (FK -> chat_sessions.id)`, `role (ENUM: USER, ASSISTANT, TOOL)`, `content (TEXT)`, `tool_calls_json (JSONB NULLABLE)`, `created_at`.
- **`faq_entries`**: `id (UUID PK)`, `slug (UNIQUE)`, `category`, `question`, `answer`, `is_active`, `sort_order`.
- **`wishlist`**: `user_id (FK -> users.id)`, `property_id (FK -> properties.id)`, `created_at`, `PRIMARY KEY (user_id, property_id)`.
- **`recently_viewed`**: `id (UUID PK)`, `user_id (FK -> users.id NULLABLE)`, `guest_token (NULLABLE)`, `property_id (FK -> properties.id)`, `viewed_at`. Index: `(user_id, viewed_at DESC)`.
- **`collections`** & **`collection_items`**: `collections(id, slug UNIQUE, title, subtitle, is_active, sort_order)`; `collection_items(collection_id, property_id, sort_order, PK(collection_id, property_id))`.
- **`reviews`**: `id (UUID PK)`, `booking_id (FK -> bookings.id UNIQUE)`, `property_id (FK -> properties.id)`, `guest_id (FK -> users.id)`, `rating (SMALLINT 1..5)`, `comment`, `created_at`.
- **`content_banners`**: `id (UUID PK)`, `title`, `subtitle`, `image_key`, `target_url`, `sort_order`, `is_active`.
- **`admin_settings`**: `key (TEXT PK)`, `value (JSONB)`, `updated_by (FK -> users.id)`, `updated_at`. Includes `gst_rate_bps`, `hold_window_minutes`, `cleaning_buffer_minutes`, `commission_bps`, `daily_checkin_time`, `daily_checkout_time`, `reward_tiers` (Silver/Gold/Platinum thresholds & cashback %), `gift_card_amounts`, `gift_card_expiry_days`.
- **`jobs`** (Postgres `JobQueue`): `id (UUID PK)`, `type (TEXT — HOLD_EXPIRY, SEND_EMAIL, REMINDER)`, `payload (JSONB)`, `status (ENUM: PENDING, PROCESSING, DONE, FAILED)`, `run_at (TIMESTAMPTZ)`, `attempts (INT DEFAULT 0)`, `last_error (TEXT NULLABLE)`, `created_at`, `updated_at`. Index: `(status, run_at)`.
- **`audit_logs`**: `id (UUID PK)`, `actor_id (FK -> users.id NULLABLE)`, `action`, `entity_type`, `entity_id`, `metadata (JSONB)`, `created_at`.
