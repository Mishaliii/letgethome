-- Enable btree_gist for room_id + tstzrange exclusion constraint
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Generated half-open time range [start_at, buffer_end_at) covering stay + cleaning buffer
ALTER TABLE "bookings"
  ADD COLUMN "stay_range" TSTZRANGE GENERATED ALWAYS AS (tstzrange("start_at", "buffer_end_at", '[)')) STORED;

-- Prevent overlapping HELD or CONFIRMED bookings on the same room
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_no_overlap_excl"
  EXCLUDE USING gist (
    "room_id" WITH =,
    "stay_range" WITH &&
  )
  WHERE ("status" IN ('HELD', 'CONFIRMED'));

-- Wallet balance must never go negative (credit-only wallet)
ALTER TABLE "wallets"
  ADD CONSTRAINT "wallets_balance_non_negative"
  CHECK ("balance_paise" >= 0);
