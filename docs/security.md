# Security Checklist & Audit (`docs/security.md`)

**Branch:** `feat/security-hardening` | **Scope:** Phase 1 pre-release hardening review.

## 1. Covered Controls

| Area | Control Implemented |
| :--- | :--- |
| **Auth & Roles** | Short-lived in-memory JWT access tokens, rotating `httpOnly` + `sameSite=lax` + prod `secure` refresh cookies (`/api/v1/auth` path, mirrored `clearRefreshCookies`), `JwtAuthGuard`, `RolesGuard` (`GUEST`, `OWNER`, `ADMIN`), `ApprovedOwnerGuard`, Admin 2FA (`ADMIN` only), `CRON_SECRET` on `POST /jobs/run`. |
| **IDOR Ownership** | Guests limited to own `bookings`, `wallet`, `gift-cards`, `wishlist`, `properties/:id/note`, and `chat/sessions`. Owners limited to own `owner/properties`, `rooms`, `rate-plans`, `blocks`, `photos`, `owner/documents`, `owner/bookings`, `owner/ledger`, and `owner/reviews`. `files/local/docs/:filename` checks `Document.owner.userId === caller` (or `ADMIN`). |
| **Input & Output** | Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`), plain-text HTML stripping (`sanitizePlainText`), `GlobalHttpExceptionFilter` scrubbing unexpected 5xx error messages/stacks to `"Internal server error"` in `NODE_ENV=production`. Sensitive fields (`passwordHash`, `codeHash`, `tokenHash`, `guestTokenHash`, bank JSON) omitted from public responses. |
| **Uploads & KYC** | `LocalStorageProvider` verifies actual magic bytes (`JPEG`, `PNG`, `WebP`, and `PDF` only in `docs`), enforces `1 byte .. 5 MB`, generates random UUID filenames, validates `^docs/[a-zA-Z0-9._-]+$` on `CreateOwnerDocumentDto`, and checks canonical `path.resolve` containment. `GET /api/v1/files/local/docs/:filename` requires `Bearer` JWT (`OWNER` owner-match or `ADMIN`) with `X-Content-Type-Options: nosniff` + `Content-Disposition: attachment` + `Cache-Control: private, no-store`; web portals open docs via authenticated Blob URLs. |
| **Browser Security** | `apps/web/next.config.ts` sets `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag: noindex, nofollow` on `/admin` and `/owner`, and `Strict-Transport-Security` when `NODE_ENV=production`. Only `NEXT_PUBLIC_*` vars reach client code. |
| **Abuse Rate Limits** | Postgres-backed sliding-window limits (cold-start safe): Auth OTP/login/lockout (`otp_codes`, `login_attempts`), Chat (`chat_messages`), plus `rate_limit_hits` (`TODO-confirm` defaults) on `POST /callbacks` (`10/15m` IP + `3/15m` phone), `POST /reviews` (`5/hr` user, `15/hr` IP), `POST /bookings/quote` with `couponCode` (`20/10m` IP, `15/10m` user), and `POST /gift-cards/redeem` (`10/15m` user, `20/15m` IP). |
| **Secrets & Deps** | `.gitignore` ignores `.env`, `.env.local`, `.env.*` (`!.env.example`); zero `.env` commits in git history (`git log --all -- .env .env.local .env.production`). `pnpm audit --prod` reports `0` vulnerabilities. Full `pnpm audit` reports `6` findings (`4` moderate dev-only Jest `minimatch`/`glob`, `2` high Prisma CLI transitive `effect` and `mysql2`, not used at runtime because the app uses PostgreSQL via `@prisma/adapter-pg` and pins `prisma@7`). |

---

## 2. Backend Endpoint Authorization & Ownership Matrix

| Prefix / Route | Auth / Role | Ownership / Scope Rule |
| :--- | :--- | :--- |
| `GET /health`, `GET /health/db`, `GET /payments/config`, `GET /coupons/active`, `GET /search*`, `GET /properties*` (public read), `GET /collections/:slug`, `GET /faqs`, `GET /files/local/stays/:filename` | Public | Returns only `ACTIVE` properties, public non-PII summaries, and `stays/` photos. |
| `POST /auth/signup`, `login`, `admin/login/*`, `otp/*`, `password/forgot`, `password/reset`, `refresh`, `logout` | Public (credentials / cookies) | Rate-limited / locked out per IP & account; `refresh`/`logout` verify allowed origin (`assertCsrfOrigin`). |
| `POST /auth/password/set`, `POST /auth/password/change`, `GET/PATCH /users/me`, `GET/PUT /properties/:slugOrId/note` | `JwtAuthGuard` | Scoped strictly to `req.user.userId`. |
| `GET /auth/owner-check`, `GET /auth/admin-check` | `OWNER` (Approved) / `ADMIN` | Gated to `NODE_ENV === 'test'` (`404` otherwise). |
| `POST/GET/PATCH /bookings*` (except `/quote` & `/:id/complete`), `POST /payments/orders`, `GET/POST/DELETE /wishlist*`, `GET /wallet*`, `POST/GET /gift-cards*` (except mock & void), `GET /rewards/me`, `GET /referrals/me`, `POST /reviews` | `JwtAuthGuard` + `Roles(GUEST)` | Scoped to `req.user.userId` (`booking.guestId`, `wallet.userId`, completed booking check on review). |
| `POST /bookings/:id/complete` | `JwtAuthGuard` + `Roles(OWNER, ADMIN)` | `OWNER` must own `booking.room.property`; `ADMIN` unrestricted. |
| `GET/PATCH /owner/profile`, `GET/POST /owner/documents` | `JwtAuthGuard` + `Roles(OWNER)` | Scoped to caller `OwnerProfile` (allows `PENDING` owners for KYC). |
| `GET/POST/PATCH/PUT/DELETE /owner/properties*`, `rooms*`, `blocks*`, `photos*`, `bookings`, `ledger`, `reviews`, `PATCH /owner/reviews/:id/reply` | `JwtAuthGuard` + `Roles(OWNER)` + `ApprovedOwnerGuard` | Verified owner profile (`ownerId === caller`) on every property, room, rate plan, block, photo, and review. |
| `POST /files/upload` | `JwtAuthGuard` + `Roles(OWNER, ADMIN)` | Validates magic bytes (`JPEG`/`PNG`/`WebP`, + `PDF` for `docs`), `<= 5 MB`, random UUID filename. |
| `GET /files/local/docs/:filename` | `JwtAuthGuard` + `Roles(OWNER, ADMIN)` | `OWNER` restricted to matching `Document` row; `ADMIN` allowed. |
| `POST /callbacks`, `POST/GET /chat/sessions*`, `POST /recently-viewed*`, `GET /recently-viewed` | Public / Guest token or JWT | Chat sessions verify `userId` or SHA-256 `guestTokenHash`; callbacks & chat are DB rate-limited. |
| `POST /payments/webhook`, `GET /payments/mock/success/:orderId`, `POST /gift-cards/:id/mock-activate`, `POST /jobs/run` | Signature / Secret / Mode | Webhook verifies raw-body HMAC `x-razorpay-signature`; mock endpoints require `DEMO_PAYMENTS` + `MOCK` without Razorpay keys; `/jobs/run` requires `x-cron-secret`. |
| `GET/POST/PATCH/PUT/DELETE /admin*` | `JwtAuthGuard` + `Roles(ADMIN)` | Full operational access; mutations recorded in `audit_logs`. |

---

## 3. Not Covered Yet / Production Prerequisites
- **Edge DDoS & WAF:** Rely on Vercel / Cloudflare edge WAF and rate-limiting rules for volumetric L7 floods.
- **Upload Malware / AV Scanning:** Files are checked by magic bytes and size (`<= 5 MB`), not scanned by antivirus (ClamAV/VirusTotal) or re-encoded via `sharp` on upload.
- **S3 Signed KYC URLs:** Production `STORAGE_PROVIDER=S3` adapter & private S3 presigned GET URLs for `docs/` are still pending (local disk adapter enforces private auth checks today).
- **Interactive Razorpay Modal:** `CheckoutClient.tsx` currently triggers mock checkout; loading Razorpay's web Checkout JS modal is required before disabling `DEMO_PAYMENTS` on a live checkout site.
