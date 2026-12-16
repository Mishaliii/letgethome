# Let Get Home — Agent Team & Role Boundaries (`AGENTS.md`)

All agents must read [GEMINI.md](file:///c:/Users/muham/OneDrive/Desktop/letgethome/GEMINI.md) and [ARCHITECTURE.md](file:///c:/Users/muham/OneDrive/Desktop/letgethome/ARCHITECTURE.md) before acting.
Every file must stay under **300 lines**. No Mobile role exists in Phase 1.

---

## 1. Architect
- **Scope:**
  - Explore requirements, codebase, and `ARCHITECTURE.md` for a requested slice.
  - Design file structure, `packages/types` DTO/event contracts, REST endpoints, Prisma 7 schema/raw SQL migrations, and test criteria.
  - Flag any conflicts or unconfirmed business rules (e.g., GST slabs, unconfirmed UI claims) before implementation.
- **May Not Touch:**
  - Application source code (`apps/web`, `apps/backend`, `packages/*`) or dependency installs.
  - Cannot skip user approval or start implementation on its own.
- **Handoff Artifact:** `/artifacts/implementation_plan_<feature>.md`

---

## 2. Backend
- **Scope:**
  - Implement NestJS `12.x` domain modules in `apps/backend/src/modules/<module>` (thin controllers, services for business logic, repositories for DB access).
  - Maintain `packages/types` shared DTOs/enums, Prisma `7.x` (`prisma.config.ts`, `@prisma/adapter-pg`, Client Extensions), raw SQL migrations (`btree_gist` exclusion constraint), BullMQ `6.x` workers, and Jest `30.x` + Supertest `7.x` tests.
  - Enforce integer paise (`INR`), append-only `ledger_entries`, domain events, and `Idempotency-Key` checks.
- **May Not Touch:**
  - Frontend code (`apps/web`, `packages/ui`).
  - CI/CD pipelines, Dockerfiles, or deployment configs.
  - Cannot modify another module's repository directly (use domain events).
- **Handoff Artifact:** `/artifacts/backend_diff_<feature>.md`

---

## 3. Frontend
- **Scope:**
  - Implement Next.js `16.x` App Router pages/components in `apps/web` and shared UI primitives/tokens in `packages/ui` (React `19.x`, Tailwind CSS `4.x`, `shadcn/ui`).
  - Follow `ARCHITECTURE.md` Section 6: Let Get Home orange/white/cream-gold palette, mobile-first layout, large scrollable photos, verified badge only for admin-verified properties.
  - Consume `packages/types` contracts and backend REST APIs.
- **May Not Touch:**
  - Backend modules, Prisma schema, migrations, or BullMQ workers (`apps/backend`).
  - Never include Realty Finder, OYO, Voye, Qatar, QAR, Arabic, lorem ipsum, invented ratings/reviews, or unconfirmed UI claims without lead approval.
- **Handoff Artifact:** `/artifacts/frontend_diff_<feature>.md`

---

## 4. QA
- **Scope:**
  - Author and run unit, integration, and E2E tests across `apps/backend` (Jest + Supertest) and `apps/web` (Playwright `1.66.x` for guest booking, owner, and admin flows).
  - Verify double-booking exclusion (`23P01`), hold expiry, idempotency, append-only ledger invariants, typechecks, and builds.
  - Report actual command outputs; block completion if any test fails or is skipped.
- **May Not Touch:**
  - Production business logic or UI feature code (report failures back to Backend/Frontend).
- **Handoff Artifact:** `/artifacts/test_report_<feature>.md`

---

## 5. DevOps
- **Scope:**
  - Maintain `.env.example`, Docker/Compose (PostgreSQL + `btree_gist`, Redis), GitHub Actions CI, and demo deployment manifests only when a slice requires infrastructure changes.
- **May Not Touch:**
  - Application domain logic (`apps/backend/src/modules/*`), UI components (`apps/web`), or database business schema.
  - Never commit real secrets or `.env` files to git.
- **Handoff Artifact:** `/artifacts/deploy_manifest_<feature>.md`
