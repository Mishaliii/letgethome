# Testing & Endpoint Guide (`docs/TESTING.md`)

## 1. Running Automated Tests

- **Backend unit + integration tests (Jest + Supertest against Supabase):**
  ```bash
  pnpm test
  ```
- **End-to-end smoke flow (`search` -> `quote` -> `hold` -> `mock payment` -> `cancel` + DB cleanup):**
  ```bash
  pnpm demo:smoke
  ```
- **Web Playwright tests (starts/uses `apps/web`):**
  ```bash
  pnpm --filter @letgethome/web exec playwright test
  ```
- **Typecheck & full build:**
  ```bash
  pnpm -r typecheck && pnpm -r build
  ```

---

## 2. Interactive Swagger UI (Development Only)

When `NODE_ENV` is not `production`, Swagger UI is mounted at:
`http://localhost:4000/api/docs`

---

## 3. Trying Endpoints Manually (`http://localhost:4000/api/v1`)

| Flow | Method & Path | Sample Body / Query | Expected Response |
| :--- | :--- | :--- | :--- |
| Health check | `GET /health` | — | `200` `{"status":"ok","service":"letgethome-backend","database":"up"}` |
| Request OTP | `POST /auth/otp/request` | `{"email":"guest@example.com"}` | `201` `{"message":"OTP sent","expiresInMinutes":10}` (code logged in backend console) |
| Verify OTP | `POST /auth/otp/verify` | `{"email":"guest@example.com","code":"123456"}` | `200` `{"accessToken":"...","user":{...}}` + `httpOnly` refresh cookie |
| Search stays | `GET /search` | `?q=Kochi&type=HOURLY&guests=2` | `200` `{"items":[...],"total":...}` |
| Property details | `GET /properties/:slugOrId` | `/properties/LGH-KOC-001` | `200` property with `rooms` & `ratePlans` |
| Availability | `GET /properties/:slugOrId/availability` | `?type=HOURLY&startAt=...&hours=3` | `200` available rooms + matching rate plans |
| Booking quote | `POST /bookings/quote` | `{"roomId":"...","ratePlanId":"...","type":"HOURLY","startAt":"...","hours":3}` | `200` `{baseAmountPaise, gstPaise, totalAmountPaise}` |
| Create hold | `POST /bookings` | Header `Idempotency-Key: <uuid>` + quote body | `201` `{bookingId, status:"HELD", providerOrderId}` |
| Mock payment | `GET /payments/mock/success/:orderId` | Path param `orderId` (`providerOrderId`) | `200` `{"ok":true,"bookingId":"...","status":"CONFIRMED"}` |
| Cancel booking | `POST /bookings/:id/cancel` | Header `Idempotency-Key: <uuid>`, `{"refundTo":"ORIGINAL"}` | `200` `{bookingId, status:"CANCELLED", refundPaise}` |
| Active coupons | `GET /coupons/active` | — | `200` array of active coupons |
| Request callback | `POST /callbacks` | `{"name":"Asha","phone":"+919876543210","city":"Kochi"}` | `201` `{id, status:"NEW", createdAt}` |
| Run due jobs | `POST /jobs/run` | Header `x-cron-secret: <CRON_SECRET>` | `200` `{"ok":true,"processed":N,"failed":0}` |
| Confirm chat callback | `POST /chat/sessions/:id/confirm-callback` | `{"name":"Asha","phone":"+919876543210"}` + `x-guest-token` | `201` `{sessionId, reply}` |

---

## 4. Chatbot & Gemini Free Tier Notice

> **Important Privacy Decision (`TODO-confirm`):** Google's Gemini Developer API **Free Tier** may use submitted prompts to improve Google products (`pricing.md`). Before enabling a Free Tier `GEMINI_API_KEY` for real customer chats, the project lead must decide whether to upgrade to a **Paid Tier** key or keep `CHAT_ENABLED=false` / `CHAT_PROVIDER=MOCK` for customer traffic.
