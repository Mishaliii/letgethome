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

## 5. Frontend — Build
1. Implement `apps/web` and `packages/ui` following [ui.md](docs/architecture/ui.md) and the real logo rule.

## 6. QA — Run Every Test
1. Run all relevant Jest, Supertest, Playwright, typecheck, and build commands.
2. If any test fails, fix and re-run before continuing.

## 7. DevOps — Only If Needed
1. Run **only** if the slice adds environment variables or services (update `.env.example`, Docker/CI; never commit secrets).

## 8. Final Report & Merge
1. Write `/artifacts/final_report_<feature-name>.md` with the 3-part plain-English report and the real passing test output.
2. Commit in small focused commits, merge `feat/<feature-name>` into `main`, and delete the branch.
