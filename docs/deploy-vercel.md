# Deploying Let Get Home on Vercel

This repository deploys a single Vercel project using [vercel.json](../vercel.json) **Services** (`web` at `apps/web/` and `api` at `apps/backend/`) backed by one Supabase PostgreSQL + S3 Storage project. Never commit `.env` or real secrets.

---

## 1. Dashboard Setup Checklist

1. **Import repository:** In Vercel Dashboard, select **Add New -> Project** and import the repository from GitHub with Root Directory left as `.` (repository root).
2. **Verify Build & Services:** Confirm Vercel detects [vercel.json](../vercel.json) (`web` on Next.js, `api` on NestJS, `"fluid": true`, `"regions": ["bom1"]`, and Service Binding for `BACKEND_INTERNAL_URL`). Keep **Install Command** and **Build Command** at their defaults so Vercel shares one root `pnpm install` (which automatically runs `postinstall` -> `pnpm prepare:vercel` to compile `@letgethome/types` and run `prisma generate` before the two parallel builds start).
3. **Pin Node.js Version & Function Tier:** In **Project Settings -> Build & Deployment -> Node.js Version**, select **`22.x`** (matching `.nvmrc` and `package.json#engines`). Under **Project Settings -> Functions**, confirm **Fluid Compute** is enabled and choose your desired Function CPU/Memory preset (Vercel disallows `memory` inside `vercel.json` when Fluid Compute is enabled).
4. **Set Environment Variables:** Add all required variables (and any optional integrations) from Section 2 to **Production** (and **Preview** if using preview deployments).
5. **Run database migrations & initial admin setup:** From a trusted local terminal or CI job with your production `DIRECT_URL`, `DATABASE_URL`, `ADMIN_EMAIL`, and `ADMIN_INITIAL_PASSWORD`:
   - `pnpm db:migrate`
   - `pnpm db:seed` (optional demo/catalog seed; review `admin_settings` placeholders first)
   - `pnpm admin:create` (creates the initial `ADMIN` with `mustChangePassword=true`)
6. **Configure Custom Domain & CORS:** Attach your custom domain under **Settings -> Domains**, then set `CORS_ORIGIN` to the exact HTTPS origin(s) (no trailing slash).
7. **Redeploy:** Trigger **Deployments -> Redeploy** (with build cache cleared if env vars changed) so `NEXT_PUBLIC_*` and backend env vars take effect.
8. **Run Production Smoke Checks:**
   - `GET https://<your-domain>/api/v1/health` -> returns `{ "status": "ok", "database": "skipped" }` (light runtime check with no DB call) and `GET https://<your-domain>/api/v1/health/db` -> returns `{ "status": "ok", "database": "up" }`.
   - Load `/` and `/stays` -> stays render immediately in server HTML (`Server-Timing` + `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` on public API calls, zero `/auth/refresh` call for signed-out visitors).
   - Open `/signin` -> test Guest, Owner link, and Admin two-step sign-in; rotate initial admin password immediately when prompted.
   - Trigger `POST https://<your-domain>/api/v1/jobs/run` with header `x-cron-secret: <CRON_SECRET>` -> returns `200`.

---

## 2. Environment Variables (Placeholders Only)

| Variable | Where to get it | Required / Optional | Example / Notes |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Supabase -> Connect -> Transaction pooler (`6543`) | **Required** | `postgresql://postgres.<ref>:<pass>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require` |
| `DIRECT_URL` | Supabase -> Connect -> Session/Direct (`5432`) | **Required** | `postgresql://postgres.<ref>:<pass>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require` |
| `JWT_SECRET` | Generated random 32+ byte secret (`openssl rand -hex 32`) | **Required** | Keep secret; rotate carefully |
| `CRON_SECRET` | Generated random 32+ byte secret (`openssl rand -hex 32`) | **Required** | Protects `POST /api/v1/jobs/run` scheduled worker route |
| `CORS_ORIGIN` | Your Vercel / custom domain URL(s) | **Required** | `https://letgethome.com,https://www.letgethome.com` |
| `NODE_ENV` | Vercel sets automatically (`production`) | **Required** | Leave `production` in Vercel Production |
| `DEMO_MODE` | Manual toggle (`false` in production) | **Required** | Must be `false`; backend refuses to boot if `true` in production |
| `NEXT_PUBLIC_API_URL` | Same-origin proxy path via `vercel.json` | **Required** | `/api/v1` |
| `BACKEND_INTERNAL_URL` | Auto-injected on Vercel by `vercel.json` Service Binding (`services.web -> api`) | Optional | Defaults to `http://127.0.0.1:4000` locally; set manually only for two-project Plan B |
| `NEXT_PUBLIC_SHOW_TODO` | Feature flag (`false` for public guests) | Optional | `false` |
| `PAYMENT_PROVIDER` | Choice (`MOCK` or `RAZORPAY`) | **Required** | `MOCK` for mock/demo mode; `RAZORPAY` for Razorpay test or live mode |
| `DEMO_PAYMENTS` | Demo payment opt-in (`true` or `false`) | Optional | Defaults to `false`; set `true` **only** on a hosted demo with `PAYMENT_PROVIDER=MOCK` and empty Razorpay keys (server refuses startup if `true` alongside Razorpay keys) |
| `RAZORPAY_KEY_ID` | Razorpay Dashboard -> API Keys | Optional (req. for Razorpay) | `rzp_test_...` (test mode) or `rzp_live_...` |
| `RAZORPAY_KEY_SECRET` | Razorpay Dashboard -> API Keys | Optional (req. for Razorpay) | Secret key (kept server-side only) |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay Dashboard -> Webhooks | Optional (req. for Razorpay) | Webhook signing secret for `/api/v1/payments/webhook` |
| `STORAGE_PROVIDER` | Choice (`S3` on Vercel; local disk is ephemeral) | **Required** | `S3` |
| `S3_ENDPOINT` | Supabase -> Storage -> S3 Connection | Optional (req. for `S3`) | `https://<ref>.supabase.co/storage/v1/s3` |
| `S3_REGION` | Supabase -> Storage -> S3 Connection | Optional (req. for `S3`) | e.g. `ap-south-1` |
| `S3_BUCKET` | Supabase -> Storage bucket name | Optional (req. for `S3`) | e.g. `letgethome-media` |
| `S3_ACCESS_KEY_ID` | Supabase -> Storage -> S3 Access Keys | Optional (req. for `S3`) | Access key ID |
| `S3_SECRET_ACCESS_KEY` | Supabase -> Storage -> S3 Access Keys | Optional (req. for `S3`) | Secret access key |
| `RESEND_API_KEY` | Resend Dashboard -> API Keys | Optional (recommended) | Preferred mailer (`Resend -> SMTP -> Console`) |
| `MAIL_FROM` | Verified sender in Resend | Optional (req. for Resend) | `Let Get Home <no-reply@your-domain>` |
| `SMTP_HOST` | SMTP provider (if not using Resend) | Optional | e.g. `smtp.mailprovider.com` |
| `SMTP_PORT` | SMTP provider | Optional | `587` or `465` |
| `SMTP_USER` | SMTP provider | Optional | SMTP username |
| `SMTP_PASS` | SMTP provider | Optional | SMTP password |
| `SMTP_FROM` | Verified sender email | Optional | `Let Get Home <no-reply@your-domain>` |
| `ADMIN_ALERT_EMAIL` | Your operations inbox | Optional | `ops@your-domain` |
| `ADMIN_EMAIL` | Initial admin email (CLI `pnpm admin:create` only) | CLI only | Run `pnpm admin:create` outside runtime, no need to keep in Vercel |
| `ADMIN_INITIAL_PASSWORD` | Temporary 12+ char password (CLI only) | CLI only | Rotate on first login; remove after running `pnpm admin:create` |
| `CHAT_ENABLED` | Chatbot kill switch (`true` / `false`) | Optional | `true` |
| `CHAT_PROVIDER` | Choice (`MOCK` or `GEMINI`) | Optional | Defaults to `MOCK` unless `GEMINI_API_KEY` is set |
| `GEMINI_API_KEY` | Google AI Studio | Optional | Leave blank to keep `MockChatProvider` |
| `GEMINI_MODEL` | Google Gemini model ID | Optional | `gemini-3.5-flash-lite` |
| `GOOGLE_PLACES_API_KEY` | Google Cloud Console -> Places API (New) | Optional | Leave blank for Level A Google link-only mode |

---

## 3. Switching Between Demo Payments and Razorpay Test Mode

- **Hosted Demo Mode (`DEMO_PAYMENTS=true`):**
  1. Set `PAYMENT_PROVIDER=MOCK` and `DEMO_PAYMENTS=true`.
  2. Leave `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` empty (backend startup refuses to boot if `DEMO_PAYMENTS=true` is combined with Razorpay keys).
  3. Checkout and booking confirmation display the `"Test payment, no real money"` banner and confirm holds via `GET /api/v1/payments/mock/success/:orderId`.

- **Razorpay Test Mode (`PAYMENT_PROVIDER=RAZORPAY`):**
  1. Set `PAYMENT_PROVIDER=RAZORPAY` and remove/set `DEMO_PAYMENTS=false`.
  2. Add your test keys from **Razorpay Dashboard -> Account & Settings -> API Keys (Test Mode)**: `RAZORPAY_KEY_ID="rzp_test_..."` and `RAZORPAY_KEY_SECRET="..."`.
  3. Create a webhook pointing to `https://<your-domain>/api/v1/payments/webhook` (subscribe to `payment.captured`), and set `RAZORPAY_WEBHOOK_SECRET` to the webhook secret.
  4. Redeploy. Note: the backend creates Razorpay INR orders and verifies webhook signatures (`x-razorpay-signature` via HMAC SHA-256 on raw request bodies); wire Razorpay's browser Checkout modal script in `CheckoutClient.tsx` before turning off `DEMO_PAYMENTS=true` for interactive browser checkouts.
