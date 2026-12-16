---
description: Start and deliver a vertical feature slice using the Let Get Home governance workflow.
---

# `/start-feature <feature-name>`

Follow every step in order. Do not skip gates or combine multiple slices in one run.
All roles must obey [GEMINI.md](file:///c:/Users/muham/OneDrive/Desktop/letgethome/GEMINI.md), [ARCHITECTURE.md](file:///c:/Users/muham/OneDrive/Desktop/letgethome/ARCHITECTURE.md), and [AGENTS.md](file:///c:/Users/muham/OneDrive/Desktop/letgethome/AGENTS.md).

## 1. Pre-Flight & Branching
1. Confirm `main` builds cleanly and create/checkout a short-lived branch named `feat/<feature-name>` (e.g., `feat/auth`, `feat/booking`).
2. Confirm the slice matches the Phase 1 build order in `ARCHITECTURE.md` Section 8.

## 2. Architect — Plan
1. Read `GEMINI.md`, `ARCHITECTURE.md`, and relevant existing code.
2. Produce `/artifacts/implementation_plan_<feature-name>.md` covering:
   - Exact files to create or edit (all under 300 lines).
   - New dependencies (only if needed, pinned to verified versions).
   - `packages/types` DTOs, REST endpoints, and domain events.
   - Prisma 7 schema and any raw SQL migrations (`btree_gist` where applicable).
   - Frontend routes/components and any flagged unconfirmed UI claims.
   - Verification plan (Jest, Supertest, Playwright).

## 3. STOP — Wait for User Approval
- **STOP HERE.** Present the plan summary and open questions to the user.
- **Do not** write application code, run installs, or alter the database until the user explicitly approves the plan.

## 4. Backend — Build & Test
1. Implement backend domain modules in `apps/backend` (thin controllers, services, repositories, domain events) and shared contracts in `packages/types`.
2. Follow Prisma 7 rules (`prisma.config.ts`, `@prisma/adapter-pg`, Client Extensions, raw SQL for `EXCLUDE USING gist`).
3. Write and run Jest + Supertest unit/integration tests covering happy paths and edge cases (double-booking, idempotency, ledger).
4. Write `/artifacts/backend_diff_<feature-name>.md` with test output.

## 5. Frontend — Build
1. Implement Next.js App Router pages/components in `apps/web` and shared UI in `packages/ui`.
2. Follow `ARCHITECTURE.md` Section 6 (white/orange/cream-gold theme, mobile-first, real/confirmed copy only, no invented ratings or third-party brand leftovers).
3. Write `/artifacts/frontend_diff_<feature-name>.md`.

## 6. QA — Run Every Test
1. Run all backend tests (Jest + Supertest), frontend/typecheck/build checks, and Playwright E2E flows relevant to the slice.
2. Record exact commands and full passing output in `/artifacts/test_report_<feature-name>.md`.
3. If any check fails, stop and return to Backend/Frontend to fix before proceeding.

## 7. DevOps — Only If Needed
1. Run this step **only** if the slice adds new environment variables, services, Docker/CI steps, or deployment config.
2. Update `.env.example` (never commit secrets) and infra configs, then write `/artifacts/deploy_manifest_<feature-name>.md`.

## 8. Finish & Merge
1. Show the actual passing test output to the user.
2. Once verified, commit in small focused commits, merge `feat/<feature-name>` into `main`, and delete the feature branch.
