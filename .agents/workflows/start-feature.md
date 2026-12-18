---
description: Start and deliver a vertical feature slice using one agent wearing roles in turn.
---

# `/start-feature <feature-name>`

One agent wears each role in turn (no parallel agents). Obey [GEMINI.md](GEMINI.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [AGENTS.md](AGENTS.md).

## 1. Pre-Flight & Branching
1. Confirm `main` builds cleanly and create/checkout `feat/<feature-name>`.
2. Confirm the slice matches `S01`–`S17` in [ARCHITECTURE.md](ARCHITECTURE.md).

## 2. Architect — Plan (Under 80 Lines)
1. Read only the relevant specs/files.
2. Write `/artifacts/implementation_plan_<feature-name>.md` (under **80 lines**) listing exact files to read/edit, dependencies, `packages/types`/API/DB changes, UI notes/flagged claims, and tests.

## 3. STOP — Wait for Reviewer Approval
- **STOP HERE.** Present the plan to the user, who relays approval from a reviewer.
- **Do nothing** until the user replies with approval or a list of changes.

## 4. Backend — Build & Test
1. Read only the files named in the approved plan.
2. Implement `apps/backend` modules, `packages/types`, Prisma 7 (`prisma@7`, `@prisma/client@7`, raw SQL `btree_gist`), and Jest + Supertest tests.
3. Background work: use `POST /jobs/run` (`CRON_SECRET`) in production and `@nestjs/schedule` in local dev only; read GST, commission, and cancellation windows from `admin_settings` (`TODO-confirm` in report).
4. If endpoints were added or changed, run `pnpm --filter @letgethome/backend openapi:export` and regenerate `apps/web/src/lib/api-schema.d.ts`, and commit both.

## 5. Frontend — Build
1. Implement `apps/web` and `packages/ui` following [ui.md](docs/architecture/ui.md) and the PNG brand assets from `docs/logo/` (never `.jpeg` copies).
2. Handle unreachable or empty APIs cleanly: hide counts like `"0 stays"` and show a short friendly message (verify with the backend stopped).

## 6. QA — Run Every Test
1. Run all relevant Jest, Supertest, Playwright, typecheck, and build commands.
2. Ensure every test that writes to Supabase deletes its own rows even if the test fails.
3. If any test fails, fix and re-run before continuing.

## 7. DevOps — Only If Needed
1. Run **only** if the slice adds environment variables or services (update `.env.example`, Docker/CI; never commit secrets).

## 8. Final Report & Merge
1. Write `/artifacts/final_report_<feature-name>.md` with the 3-part plain-English report, real passing test output, whether OpenAPI + `api-schema.d.ts` was regenerated and committed, any `TODO-confirm` settings (`S05`/`S11`), and image sources/licences (`S16`).
2. Commit in small focused commits, merge `feat/<feature-name>` into `main`, and delete the branch.
