# Let Get Home — Single-Agent Role Guide (`AGENTS.md`)

One agent executes each slice by wearing these roles **in turn** (no parallel agents, no Mobile role in Phase 1).
Read [GEMINI.md](GEMINI.md) and [ARCHITECTURE.md](ARCHITECTURE.md) before acting. Every file must stay under **300 lines**.

---

## Roles (Worn Sequentially by One Agent)

1. **Architect**
   - **Scope:** Explore only the files needed; design file list, `packages/types` contracts, REST endpoints, Prisma 7 schema/raw SQL migrations, and test criteria; flag conflicts/unconfirmed UI claims.
   - **May Not Touch:** Application source code (`apps/*`, `packages/*`) or dependency installs.
   - **Artifact (under 80 lines):** `/artifacts/implementation_plan_<feature>.md` -> **STOP** and wait for user approval.

2. **Backend**
   - **Scope:** Implement NestJS `12.x` modules (`apps/backend`), `packages/types`, Prisma `7.x` (`prisma@7`, `@prisma/client@7`, `prisma.config.ts`, `@prisma/adapter-pg`, Client Extensions, raw SQL `btree_gist`), BullMQ workers, `ChatProvider` / `PaymentProvider` / `StorageProvider`, and Jest/Supertest tests.
   - **May Not Touch:** Frontend code (`apps/web`, `packages/ui`) or CI/Docker configs; no direct cross-module service calls.

3. **Frontend**
   - **Scope:** Implement Next.js `16.x` pages (`apps/web`) and UI primitives (`packages/ui`) following [ui.md](docs/architecture/ui.md), `docs/logo/letgethome-logo.png`, and `packages/types`.
   - **May Not Touch:** Backend code (`apps/backend`, Prisma); never add Realty Finder/OYO/Voye assets, Qatar/QAR/Arabic, lorem ipsum, fake ratings, or unconfirmed UI claims.

4. **QA**
   - **Scope:** Author and run Jest `30.x`, Supertest `7.x`, Playwright `1.66.x`, typecheck, and build checks; verify `23P01` exclusion, hold expiry, idempotency, append-only ledger, wallet, and chatbot guardrails.
   - **May Not Touch:** Production feature logic (switch back to Backend/Frontend role to fix failures).

5. **DevOps** *(Only when a slice adds environment variables or services)*
   - **Scope:** Update `.env.example`, Docker/Compose (PostgreSQL + `btree_gist`, Redis), or CI manifests.
   - **May Not Touch:** Domain logic, UI components, or real secrets.

---

## Feature Artifacts (Only Two Per Feature)

1. `/artifacts/implementation_plan_<feature>.md` — written by **Architect** before the STOP gate (under 80 lines).
2. `/artifacts/final_report_<feature>.md` — written after **QA** passes, containing the 3-part plain-English report plus the real passing test output.
