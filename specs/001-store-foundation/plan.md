# Implementation Plan: Store foundation

**Branch**: `001-store-foundation` (one branch and PR per phase) | **Date**: 2026-12-05 |
**Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-store-foundation/spec.md`

## Summary

Build everything Casamia's store needs before a product can be sold, in the 7 phases of
`docs/phases.md`:
1. A pnpm monorepo with strict CI and a 99% coverage gate.
2. A Medusa 2.23.2 backend seeded for Egypt (EGP, 27 governorates, 10 starting categories).
3. A bilingual Next.js 16.5 storefront shell with Arabic right to left.
4. The approved homepage, in two phases (4 and 5).
5. In phase 5, categories read from the admin, with a saved-copy fallback (collections in feature 002).
6. A one-file Docker Compose deployment with nightly backups to R2.
7. Multi-arch images on GHCR and an open, not-indexed staging site.

The technical approach comes from `research.md`. The data model (`data-model.md`, decisions
D1–D6) was approved by Adel on 5 Dec 2026.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict), running on Node 24.23.0 LTS (Adel, 5 Dec 2026;
Node 22 loses support in Apr 2027, research R1). TypeScript stays on 6, not 7, because
typescript-eslint and Medusa's CLI need 6 (R3).

**Primary Dependencies**:
- Storefront: Next.js 16.5.0 (App Router, `proxy.ts`), React 19.3.1, next-intl 4.16.3,
  Tailwind CSS 4.3.5, zod 4.6.7, libphonenumber-js 1.13.18 (country codes, Adel, 12 Dec 2026).
- Backend: Medusa 2.23.2 (framework, CLI, js-sdk, Translation Module, Redis modules, S3 file
  provider).
- Tooling: pnpm 12.26.0, ESLint 10.16.0, typescript-eslint 8.74.0, eslint-plugin-rtl-friendly
  0.5.1, Prettier 3.10.2.

**Storage**: PostgreSQL 16 (Medusa's database); Redis 7 (events, workflows, locking, cache;
optional in development); Cloudflare R2 through the S3 API (backups; category photos, D2);
storefront server memory for the saved copy of categories.

**Testing**:
- Storefront and packages: Vitest 5.1.2 with v8 coverage, Testing Library and happy-dom.
- Backend: Jest 30.5.2 with `@swc/jest` and `@medusajs/test-utils`, against real Postgres and
  Redis service containers (Medusa's runners need Jest; constitution 1.5.0).
- End to end: Playwright 1.65.2 with `@axe-core/playwright`, in English and Arabic at 375, 768,
  1440 and 2560 px.
- Other checks: Lighthouse CI or an LCP check for the homepage, actionlint for workflows, and a
  S3 test server for the backup tests (rclone's own `rclone serve s3`: MinIO no longer
  publishes its images, Dec 2026).

**Target Platform**: Linux containers on linux/arm64 (Oracle Ampere A1) and linux/amd64. Browsers:
current mobile Safari and Chrome, plus desktop Chrome, Safari, Firefox and Edge.

**Project Type**: web application. A headless commerce backend with its admin, plus a
server-rendered storefront.

**Performance Goals**: LCP < 2.5 s on a mid-range phone over 4G, with the hero photo as the LCP
element (SC-003). Category changes reach the site within 5 minutes (SC-005).

**Constraints**:
- RTL from day one, with logical properties only (lint-enforced).
- No category list in storefront code.
- Pages render with the backend down.
- Reduced motion is respected everywhere.
- One compose file and one `.env`, and a move to a new host in under an hour.
- Free tier: 2 OCPU / 12 GB for all 7 containers.
- Coverage ≥ 99%, 100% on money code, with no workarounds.

**Scale/Scope**: about 100 products at launch, low traffic. Feature 001 covers one page
(homepage), the shell, 404 and "coming soon" pages, 2 locales, 10 starting categories and 27
governorates.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan complies | Result |
|---|---|---|
| I. Backend owns business rules | The storefront calls only the Store API with the publishable key (`contracts/store-api.md`). No business rule in 001 is computed in the storefront. The price formatter only formats. Delivery zones are data, with no fee guessed. | Pass |
| II. Paid in full, confirmed safely (constitution 2.0.0; was "Review before money") | No checkout or payment in 001. Payment badges are display only. | Pass (n/a) |
| III. Bilingual and RTL | `/en` and `/ar` with `lang`/`dir`. All copy comes from message files or the content source. The rtl-friendly lint rule is an error. EGP formatting per locale has 100% coverage. | Pass |
| IV. Quiet luxury, true to design | Tokens live in `packages/design-tokens`. Adel picks every section from options or samples (phases 3–5). Every content item is asked admin-or-code and recorded in `docs/content-model.md`. Mockup photos are listed in `design/PHOTO-SOURCES.md`. No Cairo in brand copy (test). | Pass |
| V. Thoroughly tested | Every phase lists unit, integration, e2e and axe tests. The 99%/100% thresholds are enforced in CI. Workarounds are banned (FR-057). Backend on Jest and the coverage exclusion list as approved in constitution 1.5.0. | Pass |
| VI. Simple and portable | One compose file, one `.env`, R2 for files and backups, multi-arch GHCR images, no extra services, exact pins. | Pass |
| Data Model Decisions | `data-model.md` D1–D6 approved by Adel (5 Dec 2026). Any change to it goes back to him before a migration. | Pass |
| Development workflow | One PR per phase, in order. CI gates. The stack is unchanged from `docs/decisions.md`. A Node version change, if chosen, is recorded there first. | Pass |

**Post-design re-check (after Phase 1)**: no new violations. The design adds at most one small
custom module (`category_media`, approved as D2). Everything else uses Medusa's own models, and the
storefront stays a Store API client.

## Project Structure

### Documentation (this feature)

```text
specs/001-store-foundation/
├── plan.md              # this file
├── research.md          # Phase 0: decisions, versions, findings (R1–R18)
├── data-model.md        # Phase 1: proposed data model + decisions D1–D6 for Adel
├── quickstart.md        # Phase 1: run-and-check per phase
├── contracts/
│   ├── routes.md          # URLs, redirects, 404, headers, noindex
│   ├── store-api.md       # what the storefront reads from Medusa
│   ├── content-source.md  # ContentSource interface for homepage content
│   └── environment.md     # every setting, per service
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks (not created here)
```

### Source Code (repository root)

```text
package.json · pnpm-workspace.yaml · .node-version · .npmrc · tsconfig.base.json
eslint.config.js · .prettierrc · .editorconfig · .env.example · docker-compose.dev.yml
.github/workflows/
├── ci.yml                     # PR: install, lint, typecheck, test (+coverage), build, e2e; Postgres/Redis services; deploy job (phase 6)
└── images.yml                 # main: multi-arch images to GHCR (phase 7)

packages/
├── tsconfig/                  # shared strict tsconfig presets
├── eslint-config/             # flat config + rtl-friendly rule (+ local rule if needed) + fixture tests
└── design-tokens/             # colours, type, gutters, 1800 px cap, breakpoints, ease (TS + CSS variables)

apps/backend/                  # Medusa 2.23.2
├── medusa-config.ts           # env-driven; Redis modules when REDIS_URL; workerMode; admin.disable
├── jest.config.js
├── src/
│   ├── scripts/
│   │   ├── seed.ts            # idempotent seed (phase 2)
│   │   └── seed-data/         # categories.ts, governorates.ts (typed lists + unit tests)
│   ├── workflows/             # seed steps that create-if-missing
│   ├── modules/category-media/   # D2: category photos (phase 5)
│   ├── links/                    # D2: link to ProductCategory
│   └── admin/widgets/            # D2: category photo upload and homepage section
└── integration-tests/
    ├── http/                  # Store API with/without key, categories in rank order, locale
    └── setup.js

apps/storefront/               # Next.js 16.5
├── next.config.ts             # standalone output, headers (security, X-Robots-Tag), images
├── src/
│   ├── proxy.ts               # unsupported-prefix 404 + next-intl negotiation
│   ├── i18n/                  # routing.ts, request.ts, navigation.ts
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── layout.tsx     # html lang/dir, fonts, top bar, header, footer, WhatsApp
│   │   │   ├── page.tsx       # homepage sections
│   │   │   ├── coming-soon/page.tsx
│   │   │   └── not-found.tsx
│   │   ├── not-found.tsx      # English 404 for unsupported prefixes
│   │   └── robots.ts
│   ├── components/
│   │   ├── layout/            # TopBar, Header, NavMenu, PhoneMenu, Footer, Newsletter, LanguageSwitch
│   │   ├── home/              # Hero, SaleBanner, CardSection, FeatureBanner (Mattresses), PickedForYou,
│   │   │                      # MadeToMeasure, DesignerSpread, Showroom, Reviews
│   │   ├── booking/           # BookingDrawer, DayPicker, form fields
│   │   └── ui/                # Link (route-aware), Img, focus trap, motion helpers
│   ├── content/               # home.ts + ContentSource + zod schema
│   ├── lib/
│   │   ├── catalog/           # navigation.ts: Store API reader, TTL + last-good copy + log-once
│   │   ├── format/price.ts    # EGP formatter (100% coverage)
│   │   ├── dates.ts           # Egypt-time day logic: sale end, booking days
│   │   ├── phone.ts           # mobile normalise/validate (Egypt, other countries), country code list
│   │   ├── routes.ts          # built pages vs coming-soon
│   │   └── env.ts             # validated settings
│   └── messages/              # en.json, ar.json
├── public/img/                # placeholder photos copied from design/img
├── e2e/                       # Playwright specs + axe + visual snapshots
└── vitest.config.ts · playwright.config.ts

deploy/
├── docker-compose.yml         # caddy, storefront, medusa-server, medusa-worker, postgres, redis, backup
├── Caddyfile
├── .env.example
├── backup/                    # Dockerfile, backup.sh, restore.sh, crontab
├── tests/                     # smoke, backup/restore (S3 test server), post-deploy checks
└── README.md                  # Oracle setup, restore, move host in < 1 hour
apps/storefront/Dockerfile · apps/backend/Dockerfile
```

**Structure Decision**: a web-application monorepo, following `docs/decisions.md`. There are two
apps (`apps/backend`, `apps/storefront`), three shared packages, and `deploy/` for production.
Tests sit next to the code they cover (`*.test.ts(x)` in the storefront and packages, Jest specs
in the backend). The Playwright suites live in `apps/storefront/e2e`, and the deployment tests in
`deploy/tests`.

## Phase notes (how each phase uses this design)

- **Phase 1**: workspaces, pins (R1–R4), CI with coverage gates (R5). The Node check is a script
  with its own unit test.
- **Phase 2**:
  - Data model per D1 (translations), D4 (governorates) and D5 (category tree).
  - Build the seed from typed data lists through create-if-missing workflow steps (R9).
  - Set up the Redis modules and worker mode.
  - Write the integration tests per `contracts/store-api.md`.
- **Phase 3**:
  - Show Adel header and menu samples first; the words are a starting proposal.
  - Proxy and routing per `contracts/routes.md`; fonts (R7); tokens; rtl lint (R8).
  - Newsletter box without a network call. Coming-soon and 404 pages.
- **Phase 4**:
  - Show section samples first, including whether to keep the Mattresses banner and "For the
    table", and where.
  - Content source (R12), sale end date (R13), card grids for 1 to 8 cards, LCP (R17).
- **Phase 5**:
  - Data model per D2 (`category_media` module + upload widget), D3 (home section, captions)
    and D6 (Storage cards as child categories). Collections wait for feature 002.
  - Booking drawer (R13, R14), showroom, reviews.
  - Catalogue reader with fallback (R11), which removes the `categories` key from the content
    file.
- **Phase 6**: Dockerfiles, compose, Caddy, backup and restore, fail-fast entrypoints (R15).
- **Phase 7**: images workflow, staging noindex, guide, post-deploy check (R16).

## Complexity Tracking

None. The two earlier items (backend on Jest, coverage exclusions) were approved by Adel on
5 Dec 2026 and written into constitution 1.5.0.

## Decided and open

- Decided (Adel, 5 Dec 2026): Node 24 LTS (R1), Jest for the backend (R5), the coverage
  exclusion list (R5).
- Decided (Adel, 5 Dec 2026): data model D1–D6, the recommended options (`data-model.md`).
- Open, from design samples in phases 3 and 4: the header words, the new homepage spots and
  their places (spec Assumptions).
