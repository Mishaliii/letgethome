# Let Get Home — Availability Rules & Worked Examples

Back to [ARCHITECTURE.md](../../ARCHITECTURE.md).

---

## 1. Core Availability Rules

1. **Unified Time Range:** Every booking occupies `[start_at, end_at)` in `TIMESTAMPTZ` (displayed in `Asia/Kolkata`).
2. **Hourly Bookings:** `start_at` is the guest-selected check-in timestamp; `end_at = start_at + slot_hours` (defaults: `3h`, `6h`, `12h`, or configured `min_hours`).
3. **Daily Bookings:** `start_at` combines `check_in_date` + `admin_settings.daily_checkin_time` (e.g., `12:00`); `end_at` combines `check_out_date` + `admin_settings.daily_checkout_time` (e.g., `11:00`).
4. **Cleaning Buffer:** `buffer_end_at = end_at + admin_settings.cleaning_buffer_minutes`. A room is unavailable during `stay_range = [start_at, buffer_end_at)`. A new booking `[new_start, new_end + buffer)` is valid only if it does not overlap any `HELD`/`CONFIRMED` `stay_range` or `room_blocks`.

---

## 2. Worked Examples

*(Assume `cleaning_buffer_minutes = 60`, `daily_checkin_time = 12:00`, `daily_checkout_time = 11:00`.)*

### Example 1: Same-Day Hourly Booking + Cleaning Buffer
- **Existing Booking A** (3h hourly): `20 Dec 10:00` to `20 Dec 13:00`.
  - `stay_range = [20 Dec 10:00, 20 Dec 14:00)`.
- **Request B** (3h hourly at `20 Dec 13:30`): `[13:30, 17:30)` overlaps `14:00` buffer -> **Rejected**.
- **Request C** (3h hourly at `20 Dec 14:00`): `[14:00, 18:00)` touches `[10:00, 14:00)` without overlapping -> **Allowed**.

### Example 2: Daily Booking Followed by Afternoon Hourly Slot
- **Existing Booking A** (2-night daily, 18 Dec–20 Dec): `18 Dec 12:00` to `20 Dec 11:00`.
  - `stay_range = [18 Dec 12:00, 20 Dec 12:00)`.
- **Request B** (3h hourly starting `20 Dec 12:00`): `[20 Dec 12:00, 20 Dec 16:00)` -> **Allowed** (cleaning completes at `12:00`).

### Example 3: Overnight Hourly Booking Crossing Midnight
- **Existing Booking A** (12h hourly): `20 Dec 20:00` to `21 Dec 08:00`.
  - With 60-min buffer: `stay_range = [20 Dec 20:00, 21 Dec 09:00)`.
- **Effect on `20 Dec` daily booking** (`20 Dec 12:00` to `21 Dec 11:00`): **Blocked** (overlaps `20 Dec 20:00–21 Dec 09:00`).
- **Effect on `21 Dec` morning 3h hourly** (`21 Dec 08:30–11:30`): **Rejected** (overlaps buffer ending `09:00`).
- **Next valid slots on `21 Dec`:** `21 Dec 09:00` (hourly) or `21 Dec 12:00` (daily).
