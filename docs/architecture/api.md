# Let Get Home — REST API Outline (`/api/v1`)

Back to [ARCHITECTURE.md](../../ARCHITECTURE.md).

> **OpenAPI Note:** Configure `@nestjs/swagger` in `apps/backend` to serve interactive docs at `/api/docs` and export `openapi.json` so the future Flutter mobile app developer has a typed contract.

---

## 1. Public, Auth, Search & Social

| Domain | Method & Path | Roles | Notes |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/logout` | `PUBLIC` | Email/phone OTP login |
| **Users** | `GET /users/me`, `PATCH /users/me` | `GUEST, OWNER, ADMIN` | Profile & referral code |
| **Search** | `GET /search/stays`, `GET /search/near-me` | `PUBLIC` | Filters, lat/lng distance sort |
| **Properties** | `GET /properties/:id`, `GET /properties/:id/availability` | `PUBLIC` | Detail, hourly/daily slots |
| **Collections** | `GET /collections`, `GET /collections/:slug` | `PUBLIC` | Curated stay groups |
| **Wishlist** | `GET /wishlist`, `POST /wishlist/:propertyId`, `DELETE /wishlist/:propertyId` | `GUEST` | Saved stays |
| **Recent** | `GET /recently-viewed`, `POST /recently-viewed/:propertyId` | `PUBLIC, GUEST` | Guest token or user |
| **Callbacks** | `POST /callbacks` | `PUBLIC, GUEST` | Home/footer callback form |
| **Chatbot** | `POST /chatbot/message`, `GET /chatbot/sessions/:id` | `PUBLIC, GUEST` | Read tools + confirmed callback only |

---

## 2. Bookings, Payments, Wallet, Rewards & Reviews

| Domain | Method & Path | Roles | Notes |
| :--- | :--- | :--- | :--- |
| **Bookings** | `POST /bookings`, `POST /bookings/:id/cancel` | `GUEST` | Requires `Idempotency-Key` |
| **Bookings** | `GET /bookings/me`, `GET /bookings/:id` | `GUEST` | Guest booking history |
| **Payments** | `POST /payments/orders`, `POST /payments/webhook` | `GUEST` / `PUBLIC (Signed)` | Webhook requires `Idempotency-Key` / event ID |
| **Wallet** | `GET /wallet`, `GET /wallet/ledger` | `GUEST` | Credit-only balance & history |
| **Rewards** | `GET /rewards/me` | `GUEST` | Current tier & cashback rate |
| **Coupons** | `GET /coupons/active`, `POST /coupons/validate` | `PUBLIC, GUEST` | Active offers & code check |
| **Gift Cards** | `POST /gift-cards`, `POST /gift-cards/redeem`, `GET /gift-cards/me` | `GUEST` | Purchase & redeem to wallet |
| **Referrals** | `GET /referrals/me` | `GUEST` | Referral code & earned credits |
| **Reviews** | `POST /bookings/:id/reviews` | `GUEST` | Only when `COMPLETED` |

---

## 3. Owner Panel & Files

| Domain | Method & Path | Roles | Notes |
| :--- | :--- | :--- | :--- |
| **Owner** | `POST /owner/profile`, `GET /owner/profile` | `OWNER` | Onboarding & status |
| **Owner** | `CRUD /owner/properties`, `/owner/rooms`, `/owner/rate-plans`, `/owner/blocks` | `OWNER` | Inventory & manual blocks |
| **Owner** | `GET /owner/bookings`, `GET /owner/ledger`, `GET /owner/payouts` | `OWNER` | Bookings & statements |
| **Files** | `POST /files/upload-url` | `OWNER, ADMIN` | Signed URL / local upload |

---

## 4. Admin Panel

| Domain | Method & Path | Roles | Notes |
| :--- | :--- | :--- | :--- |
| **Owners** | `GET /admin/owners`, `PATCH /admin/owners/:id/status` | `ADMIN` | Approve / suspend owner |
| **Properties** | `PATCH /admin/properties/:id/approve` | `ADMIN` | Sets `status = ACTIVE` **only** |
| **Properties** | `PATCH /admin/properties/:id/verify` | `ADMIN` | Separate action: sets `verified = true` only after docs are `VERIFIED` |
| **Documents** | `PATCH /admin/documents/:id/verify` | `ADMIN` | Mark docs `VERIFIED` / `REJECTED` |
| **Bookings** | `GET/POST /admin/bookings`, `POST /admin/bookings/:id/refund` | `ADMIN` | Manual booking & refunds |
| **Payouts** | `POST /admin/payouts/run`, `GET /admin/payouts` | `ADMIN` | Payout batches |
| **Growth/CMS** | `CRUD /admin/coupons`, `/admin/collections`, `/admin/banners`, `/admin/faqs` | `ADMIN` | Offers, collections, FAQs |
| **Callbacks** | `GET /admin/callbacks`, `PATCH /admin/callbacks/:id` | `ADMIN` | Lead/callback follow-ups |
| **Settings** | `GET/PUT /admin/settings`, `GET /admin/audit-logs`, `CRUD /admin/cities`, `/admin/amenities` | `ADMIN` | GST, buffer, hold, commission, reward tiers, gift card config |
