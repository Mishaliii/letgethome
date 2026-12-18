# Let Get Home — Vercel Deployment Prep (`S17`)

Back to [ARCHITECTURE.md](../../ARCHITECTURE.md).

---

## 1. Plan A (Default): Single Vercel Project via `services`

`vercel.json` configures **one Vercel project** using Vercel Services (`vercel.com/docs/services` + `vercel.com/docs/frameworks/backend/nestjs`):
- `web`: `apps/web/` (`framework: "nextjs"`) served at `/`.
- `api`: `apps/backend/` (`framework: "nestjs"`, auto-detecting `src/main.ts`) served at `/api/(.*)`.

Because the browser sees a single origin (`NEXT_PUBLIC_API_URL="/api/v1"`), the `httpOnly` `refresh_token` cookie works without cross-origin CORS issues.

---

## 2. Plan B (Fallback Only If Plan A Fails): Two Vercel Projects

If Vercel Services cannot deploy `apps/backend` in your account/tier:
1. Create two Vercel projects from the same GitHub repo:
   - **Backend project** (Root Directory: `apps/backend`).
   - **Frontend project** (Root Directory: `apps/web`), setting `BACKEND_INTERNAL_URL="https://<backend-project>.vercel.app"` and `NEXT_PUBLIC_API_URL="/api/v1"`.
2. `apps/web/next.config.ts` already includes `rewrites()` that proxy `/api/v1/:path*` to `BACKEND_INTERNAL_URL/api/v1/:path*`, preserving the single browser origin and `httpOnly` cookie.

---

## 3. Local Development (`pnpm dev`)

Running `pnpm dev` from the workspace root starts `apps/backend` (`PORT=4000`) and `apps/web` (`PORT=3000`) in parallel. `apps/web/next.config.ts` proxies `/api/v1/*` to `http://localhost:4000/api/v1/*`, matching production URL paths identically.

---

## 4. Serverless Jobs (`POST /api/v1/jobs/run` & `CRON_SECRET`)

- **Production:** Zero timers run in production (`DevCronService` is disabled when `NODE_ENV !== 'development'` or `VERCEL === '1'`).
- **Endpoint:** `POST /api/v1/jobs/run` requires either `x-cron-secret: <CRON_SECRET>` or `Authorization: Bearer <CRON_SECRET>`.
- **Vercel Hobby Plan Limit:** Vercel Hobby allows Cron Jobs at most **once per day** (`0 0 * * *`). For 1-minute hold expiry (`S05`) and email reminders (`S07`) on Hobby, use an external pinger (e.g., cron-job.org, GitHub Actions, or Better Stack) calling `POST https://<domain>/api/v1/jobs/run` with `x-cron-secret: <CRON_SECRET>` every minute, or upgrade to Vercel Pro.
