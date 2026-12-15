---
description: "Task list for feature 001 – Store foundation"
---

# Tasks: Store foundation

**Input**: Design documents from `specs/001-store-foundation/` (plan.md, spec.md, research.md,
data-model.md, contracts/, quickstart.md)

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: REQUIRED. The spec (FR-055 to FR-057) and constitution V require tests in the same PR,
written with or before the code. In each story, test tasks come first and must fail before the
code they cover exists. Coverage ≥ 99% per workspace (100% for `src/lib/format/price.ts`). No
skipped, weakened or mocked-away tests. When a test cannot pass honestly, stop and ask Adel.

**Organization**: Tasks are grouped by user story. Each story is delivered by one of the 7
pull requests in `docs/phases.md`.

## How the task sections map to delivery phases (one PR each)

`/speckit-implement Phase N only` means the delivery phase N of `docs/phases.md`. Do exactly
these sections, then stop, commit, push and open the PR:

| Delivery phase (PR) | Task sections | Task IDs |
|---|---|---|
| 1 – Monorepo skeleton and CI | Phase 1 Setup, Phase 2 Foundational, Phase 3 US1 | T001–T022 |
| 2 – Medusa backend and Egypt seed | Phase 4 US2 | T023–T047 |
| 3 – Storefront shell | Phase 5 US3 | T048–T091 |
| 4 – Homepage part 1 | Phase 6 US4 | T092–T118 |
| 5 – Homepage part 2 and backend connection | Phase 7 US5, Phase 8 US6 | T119–T168, T212, T213 |
| 6 – Production Docker | Phase 9 US7 | T169–T188, T208–T210, T215, T216 |
| 7 – Ship to staging | Phase 10 US8, Phase 11 Polish | T189–T207, T211, T214 |

Every PR also: lists any improvements over the mockup for Adel; keeps `docs/content-model.md`
and `design/PHOTO-SOURCES.md` up to date; passes CI with no skipped tests.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story (US1 … US8 from spec.md)
- **⏸ Adel**: a gate. Show Adel the options and wait for his pick before the tasks after it.

## Path conventions

Monorepo per plan.md: `apps/backend/`, `apps/storefront/`, `packages/*`, `deploy/`, root configs.

---

## Phase 1: Setup (shared infrastructure) · PR 1

**Purpose**: the empty monorepo with pinned tools (research R1–R4).

- [X] T001 Create root `package.json` (private, `"packageManager": "pnpm@12.26.0"`, `"engines": {"node": ">=24"}`, scripts `lint`, `typecheck`, `test`, `build`, `format` running `pnpm -r` in topological order) and `pnpm-workspace.yaml` (`apps/*`, `packages/*`)
- [X] T002 [P] Create `.node-version` (`24.23.0`) and `.npmrc` (`engine-strict=true`, `save-exact=true`)
- [X] T003 [P] Create `.editorconfig`, `.prettierrc` and `.prettierignore` (Prettier 3.10.2)
- [X] T004 [P] Create `.gitignore` (node_modules, `.next`, `.medusa`, `coverage`, Playwright reports, `.env*` except `.env.example`) and root `.env.example` with one empty section per service from `specs/001-store-foundation/contracts/environment.md`
- [X] T005 [P] Create placeholder workspaces `apps/storefront/package.json`, `apps/backend/package.json`, `packages/design-tokens/package.json` with `src/index.ts` exports and the four scripts, exact versions only

---

## Phase 2: Foundational (blocking prerequisites) · PR 1

**Purpose**: shared TypeScript, lint and test settings that every later phase uses.

**⚠️ CRITICAL**: no user story work starts before this phase is done.

- [X] T006 Create `packages/tsconfig/base.json` (TypeScript 6.0.3, `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `verbatimModuleSyntax`) and root `tsconfig.base.json` extending it; every workspace `tsconfig.json` extends it
- [X] T007 Create `packages/eslint-config/index.js` flat config: ESLint 10.16.0, typescript-eslint 8.74.0 type-aware rules, Prettier-compatible, plus `vitest/no-disabled-tests`, `vitest/no-focused-tests`, `jest/no-disabled-tests`, `jest/no-focused-tests` as errors (a skipped test fails lint, FR-003); root `eslint.config.js` uses it
- [X] T008 Create root `vitest.shared.ts` exporting the coverage settings for every Vitest workspace: v8 provider, thresholds 99 for lines, branches, functions and statements, and only the exclusions approved in `.specify/memory/constitution.md` principle V
- [X] T009 Create root `vitest.config.ts` for root-level scripts (`scripts/**`) using `vitest.shared.ts`

**Checkpoint**: shared settings ready.

---

## Phase 3: User Story 1 - Every change is checked before it lands (Priority: P1) 🎯 MVP · PR 1

**Goal**: a change with a lint error, type error, failing or skipped test, or broken build cannot merge.

**Independent Test**: open a change with each kind of failure; each blocks the merge; a clean change passes.

### Tests for User Story 1 ⚠️ write first

- [X] T010 [P] [US1] Unit test `scripts/check-node-version.test.ts`: rejects 22.21.0, 22.23.5 and 23.x with a message naming Node 24; accepts 24.0.0, 24.23.0 and 26.x
- [X] T011 [P] [US1] Workspace sanity test `scripts/workspace.test.ts`: every workspace `package.json` has a name and the four scripts, its `exports` resolve to existing files, and every dependency version is exact (no `^`, `~`, `*`)
- [X] T012 [P] [US1] Gate test `scripts/gates.test.ts`: copies fixtures from `scripts/fixtures/` into a temp workspace and asserts a non-zero exit for a lint error, a type error, a failing test, a skipped test (`it.skip`) and a failing build, and zero for the clean fixture
- [X] T013 [P] [US1] Sample tests `packages/design-tokens/src/index.test.ts` (Vitest) and `apps/storefront/src/index.test.ts` (Vitest) and `apps/backend/src/__tests__/index.unit.spec.ts` (Jest)

### Implementation for User Story 1

- [X] T014 [US1] Implement `scripts/check-node-version.mjs` (exported pure check + CLI) and wire it as the root `preinstall` script
- [X] T015 [P] [US1] Create the gate fixtures in `scripts/fixtures/` (clean, lint-error, type-error, failing-test, skipped-test, build-error)
- [X] T016 [P] [US1] Add `vitest.config.ts` to `packages/design-tokens` and `apps/storefront` using `vitest.shared.ts`
- [X] T017 [P] [US1] Add `apps/backend/jest.config.js` (Jest 30.5.2, `@swc/jest`, `coverageProvider: "v8"`, thresholds 99 per research R5, approved exclusions only) and `apps/backend/package.json` test script
- [X] T018 [US1] Create `.github/workflows/ci.yml` on `pull_request` and push to `main`: Node from `.node-version`, Corepack pnpm, cached pnpm store, `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (with coverage), `pnpm build`
- [X] T019 [US1] Add an actionlint step to `.github/workflows/ci.yml`
- [X] T020 [US1] Write the developer section of root `README.md`: requirements, the five root commands, how CI gates work
- [X] T021 [US1] Run `pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build` locally (quickstart Phase 1) and commit `pnpm-lock.yaml`
- [X] T022 [US1] ⏸ Adel: ask him to make the `ci` check required on `main` in the GitHub branch protection (or to approve doing it with `gh api`); record the setting in `README.md` (done 11 Dec 2026 with Adel's approval: `ci` and `e2e` required, up to date with `main`, admins included)

**Checkpoint**: PR 1 complete. CI is green and blocks bad changes.

---

## Phase 4: User Story 2 - The owner signs in to a store set up for Egypt (Priority: P1) · PR 2

**Goal**: Medusa 2.23.2 backend, idempotent Egypt seed, owner login (FR-006 to FR-011).

**Independent Test**: quickstart Phase 2: start DB, seed twice, sign in, see region, 27 zones and 10 categories.

### Tests for User Story 2 ⚠️ write first

- [X] T023 [P] [US2] Unit test `apps/backend/src/scripts/seed-data/__tests__/categories.unit.spec.ts`: exactly 10 entries; handles unique and match `^[a-z0-9-]+$` (data-model.md `ProductCategory.handle`); ranks unique among siblings from 0 (`ProductCategory.rank`); EN `ProductCategory.name` and AR translation non-empty; the 5 rooms have `ProductCategory.parent_category_id` = furniture (D5); all `ProductCategory.is_active` true and `ProductCategory.is_internal` false
- [X] T024 [P] [US2] Unit test `apps/backend/src/scripts/seed-data/__tests__/governorates.unit.spec.ts`: exactly 27 entries, ISO 3166-2 codes unique (data-model.md `ServiceZone.metadata` `iso_code`, `GeoZone.province_code`), English `ServiceZone.name` and Arabic `name_ar` non-empty
- [X] T025 [P] [US2] Unit test `apps/backend/src/config/__tests__/modules.unit.spec.ts`: with `REDIS_URL` the Redis event bus, workflow engine, locking and cache modules are registered; without it none are; `WORKER_MODE` and `ADMIN_DISABLED` map to `workerMode` and `admin.disable`
- [X] T026 [P] [US2] Integration test `apps/backend/integration-tests/http/seed.spec.ts` (calls `runSeed` in-process inside `medusaIntegrationTestRunner`, never through a child process, so coverage counts): on an empty DB the seed creates the store (EGP), sales channel, publishable key, region Egypt, stock location "Workshop", fulfillment set with 27 service zones, 10 categories with `ar-EG` translations and the owner (SC-008)
- [X] T027 [P] [US2] Integration test in `apps/backend/integration-tests/http/seed-idempotent.spec.ts` (calls `runSeed` in-process): running the seed 2 and 3 times keeps every count; with partial data only the missing parts are added; without `ADMIN_EMAIL` or `ADMIN_PASSWORD` it fails with a clear message and writes nothing
- [X] T028 [P] [US2] Integration test `apps/backend/integration-tests/http/store-categories.spec.ts` per `contracts/store-api.md` "Phase 2 check": with the key, groups in rank order and rooms as children of furniture; `x-medusa-locale: ar-EG` returns Arabic names; without the key the request is refused (FR-009)
- [X] T029 [P] [US2] Integration test `apps/backend/integration-tests/http/auth.spec.ts`: the owner signs in with the right password and is refused with a wrong one

### Implementation for User Story 2

- [X] T030 [US2] Scaffold Medusa 2.23.2 in `apps/backend` (all `@medusajs/*` pinned to 2.23.2), trim the starter's demo code, keep `src/api`, `src/scripts`, `src/workflows`, `src/admin`
- [X] T031 [P] [US2] Create `docker-compose.dev.yml` at the root: Postgres 16 and Redis 7 with health checks and named volumes
- [X] T032 [P] [US2] Create `apps/backend/.env.example` with every backend variable from `contracts/environment.md`
- [X] T033 [US2] Implement `apps/backend/src/config/modules.ts` (pure builder of the module list, worker mode and admin flag, research R9) and `apps/backend/medusa-config.ts` that only calls it with `process.env`
- [X] T034 [P] [US2] Create `apps/backend/src/scripts/seed-data/categories.ts`: the 10 starting categories from data-model.md "Starting categories" (`ProductCategory.handle`, `.name`, `.rank`, `.parent_category_id`, `.is_active`, `.is_internal`) with Arabic names for the `ar-EG` translation (D1)
- [X] T035 [P] [US2] Create `apps/backend/src/scripts/seed-data/governorates.ts`: the 27 governorates (ISO code, EN name, AR name) per data-model.md "Governorates" and D4
- [X] T036 [US2] Implement create-if-missing steps in `apps/backend/src/workflows/seed/ensure-store.ts`, `ensure-sales-channel.ts`, `ensure-publishable-key.ts`, `ensure-region.ts` and `ensure-stock-location.ts` using `@medusajs/core-flows` workflows, each looking up by a stable key first
- [X] T037 [US2] Implement `apps/backend/src/workflows/seed/ensure-delivery-zones.ts`: fulfillment set "Egypt delivery" (type shipping) with one service zone per governorate (`ServiceZone.name`, `ServiceZone.metadata` per data-model.md D4) and one province geo zone each (`GeoZone.province_code`); no shipping options or fees
- [X] T038 [US2] Implement `apps/backend/src/workflows/seed/ensure-categories.ts` (tree per D5, parents before children) and `ensure-translations.ts` (`ar-EG` translations of `ProductCategory.name` through the Translation Module, D1)
- [X] T039 [US2] Implement `apps/backend/src/workflows/seed/ensure-owner.ts`: owner user and email/password auth identity from `ADMIN_EMAIL` / `ADMIN_PASSWORD`
- [X] T040 [US2] Implement `apps/backend/src/scripts/seed.ts`: export `runSeed(container)`, which does all the work; the default export used by `medusa exec` only calls it. `runSeed` checks owner credentials before any write, runs the ensure steps in order, prints the publishable key and "nothing to add" when nothing changed; add `"seed": "medusa exec ./src/scripts/seed.ts"` to `apps/backend/package.json`
- [X] T041 [US2] Add `apps/backend/integration-tests/setup.js` (MetadataStorage clear) and the `test:integration:http` / `test:unit` scripts per research R5
- [X] T042 [US2] Add Postgres 16 and Redis 7 service containers and the backend integration test step to `.github/workflows/ci.yml`
- [X] T043 [US2] Add a test that boots the backend with Redis modules (`REDIS_URL` set) and in-memory (unset) in `apps/backend/integration-tests/http/boot.spec.ts`
- [X] T044 [US2] Document backend dev commands (quickstart Phase 2) in `apps/backend/README.md`
- [X] T045 [US2] Run quickstart Phase 2 by hand: admin at `http://localhost:9000/app` shows region, zones and categories with Arabic translations
- [X] T046 [US2] Confirm backend coverage ≥ 99% in `apps/backend/coverage/` and fix gaps with real tests only
- [X] T047 [US2] ⏸ Adel: show him the 10 categories and Arabic names in the admin for review; apply his corrections to `apps/backend/src/scripts/seed-data/categories.ts`

**Checkpoint**: PR 2 complete. The owner can sign in to a store set up for Egypt.

---

## Phase 5: User Story 3 - A visitor gets the site in their language (Priority: P1) · PR 3

**Goal**: the bilingual, RTL-ready storefront shell (FR-012 to FR-026).

**Independent Test**: quickstart Phase 3: redirects, language switch, phone menu, 404, at 375/768/1440/2560 px in both languages.

### Gates

- [X] T048 [US3] ⏸ Adel: show design samples (screenshots or sketches) of the header and its menus with the starting words, including how Furniture shows its rooms and Bespoke vs "Made to measure" vs "Custom"; also the footer and phone menu. Record his picks in `docs/homepage-design.md`
- [X] T049 [US3] ⏸ Adel: for every text, link and setting in the top bar, header, footer, newsletter and WhatsApp button, ask admin-editable or fixed; record answers in `docs/content-model.md`

### Tests for User Story 3 ⚠️ write first

- [X] T050 [P] [US3] Proxy unit test `apps/storefront/src/proxy.test.ts`: every row of `contracts/routes.md` "Language negotiation" (cookie wins, `ar*` → `/ar`, others → `/en`, no-locale paths keep path and query, `/fr/...` and `/en-gb/x` → English 404 without redirect, invalid cookie ignored)
- [X] T051 [P] [US3] Messages test `apps/storefront/src/messages/messages.test.ts`: same keys in `en.json` and `ar.json`, no empty strings, no "Cairo" (case ignored) in either (FR-017, FR-018)
- [X] T052 [P] [US3] RTL lint fixture test `packages/eslint-config/test/rtl.test.ts`: physical classes (`ml-4`, `pr-2`, `left-0`, `text-left`, `border-l`, `rounded-r-md`) error; logical ones pass (research R8)
- [X] T053 [P] [US3] CSS logical-property test `apps/storefront/src/app/css.test.ts`: no `left`, `right`, `margin-left`, `padding-right` etc. in `src/**/*.css`
- [X] T054 [P] [US3] Price formatter test `apps/storefront/src/lib/format/price.test.ts`: "EGP 48,000" / "48,000 ج.م", zero, EGP 1,250,000, rejects non-integers (100% coverage, FR-019)
- [X] T055 [P] [US3] Env test `apps/storefront/src/lib/env.test.ts`: valid settings parse; missing or invalid required settings are named (WhatsApp number and Instagram account are admin content, not settings: Adel, 5 Dec 2026)
- [X] T056 [P] [US3] Routes test `apps/storefront/src/lib/routes.test.ts`: built pages link to themselves, all others to `/{locale}/coming-soon` (FR-026)
- [X] T057 [P] [US3] Design tokens test `packages/design-tokens/src/tokens.test.ts`: token values match `docs/homepage-design.md` "Tokens" and the CSS variables file matches the TS values
- [X] T058 [P] [US3] TopBar test `apps/storefront/src/components/layout/TopBar.test.tsx`: shows the sale line, rotates lines on a timer (fake timers), does not rotate with reduced motion
- [X] T059 [P] [US3] Header test `apps/storefront/src/components/layout/Header.test.tsx`: transparent at top, solid after scroll; group words come from the categories in rank order; a renamed category shows its new name; Search, Account, Bag (0), language switch present
- [X] T060 [P] [US3] PhoneMenu test `apps/storefront/src/components/layout/PhoneMenu.test.tsx`: opens full screen, traps focus, closes on Escape and on link click, returns focus to "Menu"
- [X] T061 [P] [US3] LanguageSwitch test `apps/storefront/src/components/layout/LanguageSwitch.test.tsx`: links to the same path in the other locale and sets `NEXT_LOCALE`
- [X] T062 [P] [US3] Newsletter test `apps/storefront/src/components/layout/Newsletter.test.tsx`: empty and invalid email show a message in both languages; valid email shows the thank-you; no network request (data-model.md Newsletter sign-up.email, FR-024)
- [X] T063 [P] [US3] WhatsAppButton test `apps/storefront/src/components/layout/WhatsAppButton.test.tsx`: links to `wa.me/<number>`; hidden when the number is empty; Instagram link follows the same rule (FR-025) (removed with the button, Adel, 13 Dec 2026: its logo is not premium; the footer's WhatsApp link stays, and `src/app/[locale]/layout.test.tsx` checks it is the only one)
- [X] T064 [P] [US3] Footer test `apps/storefront/src/components/layout/Footer.test.tsx`: newsletter, Shop column from categories, Help and Contact columns, wordmark, "© <year> Casamia", 5 payment badges, Privacy · Terms; no dead links
- [X] T065 [P] [US3] Layout test `apps/storefront/src/app/[locale]/layout.test.tsx`: `<html lang dir>` is `en`/`ltr` and `ar`/`rtl`; hreflang alternates present
- [X] T066 [P] [US3] Playwright `apps/storefront/e2e/shell.spec.ts`: redirects, language switch keeps the page, `/fr/x` English 404, `/en/unknown` and `/ar/unknown` branded 404 in that language, coming-soon page, header 3 to 8 groups fit at 1440 and 2560 px without wrapping
- [X] T067 [P] [US3] Playwright `apps/storefront/e2e/responsive.spec.ts`: at 375, 768, 1440, 2560 px in en and ar, no horizontal scroll, header and footer visible; axe finds no serious or critical issues (SC-002, SC-004); the footer's link columns fit their words from 1001 to 1440 px (Adel, 11 Dec 2026)
- [X] T068 [P] [US3] Playwright `apps/storefront/e2e/links.spec.ts`: follows every `<a href>` on the homepage, header, footer and phone menu in en and ar; each reaches a built page, a section of the page or the coming-soon page with status 200 (FR-026, `contracts/routes.md`)

### Implementation for User Story 3

- [X] T069 [US3] Scaffold Next.js 16.5.0 in `apps/storefront` (React 19.3.1, Tailwind 4.3.5, next-intl 4.16.3, zod 4.6.7, all pinned): `package.json`, `next.config.ts` (`output: "standalone"`), `tsconfig.json`, `postcss.config.mjs`
- [X] T070 [P] [US3] Configure `apps/storefront/vitest.config.ts` (happy-dom, Testing Library, `vitest.shared.ts`, 100% per-file threshold for `src/lib/format/price.ts`) and `apps/storefront/playwright.config.ts` (en/ar projects, the four widths)
- [X] T071 [P] [US3] Fill `packages/design-tokens/src/tokens.ts` and `packages/design-tokens/src/tokens.css` (paper, paper2, ink, mute, line, gutters 48/18 px, 1800 px cap, larger type ≥ 1800 px, breakpoints, ease)
- [X] T072 [US3] Add `eslint-plugin-rtl-friendly` 0.5.1 (`no-physical-properties` as error) to `packages/eslint-config/index.js`; add a local rule in `packages/eslint-config/rules/` only if T052 shows a gap
- [X] T073 [US3] Create `apps/storefront/src/app/globals.css`: Tailwind 4 theme from the tokens, logical properties only, reduced-motion base rules
- [X] T074 [P] [US3] Create `apps/storefront/src/app/fonts.ts` (`next/font/google`: Cormorant Garamond 300/300i/400/500, Hanken Grotesk 300/400/500, IBM Plex Sans Arabic 300/400, swap, CSS variables)
- [X] T075 [US3] Create `apps/storefront/src/i18n/routing.ts`, `request.ts` and `navigation.ts` (locales en/ar, `localePrefix: "always"`, detection on, `NEXT_LOCALE` cookie 1 year)
- [X] T076 [US3] Implement `apps/storefront/src/proxy.ts`: unsupported language-code prefix → English 404 rewrite, then `createMiddleware(routing)` (research R6, `contracts/routes.md`)
- [X] T077 [P] [US3] Write `apps/storefront/src/messages/en.json` and `ar.json` (Arabic drafted for Adel's review)
- [X] T078 [P] [US3] Implement `apps/storefront/src/lib/format/price.ts`, `src/lib/env.ts` (zod) and `src/lib/routes.ts`
- [X] T079 [US3] Create the content source skeleton `apps/storefront/src/content/source.ts`, `schema.ts` and `home.ts` with the `categories` key (`NavCategory` shape from `contracts/store-api.md`, filled from the 10 starting categories) and the site content of the shell (`SiteContent`: top bar, header links, Help links, WhatsApp and Instagram, newsletter line, payment badges; T049), per `contracts/content-source.md`
- [X] T080 [P] [US3] Create UI helpers `apps/storefront/src/components/ui/Link.tsx` (route-aware), `useFocusTrap.ts`, `useReducedMotion.ts`
- [X] T081 [P] [US3] Implement `apps/storefront/src/components/layout/TopBar.tsx`
- [X] T082 [US3] Implement `apps/storefront/src/components/layout/Header.tsx` and `NavMenu.tsx` per Adel's pick in T048 (group words from categories, Bespoke, Showroom, Sale, language switch, Search, Account, Bag (0))
- [X] T083 [P] [US3] Implement `apps/storefront/src/components/layout/PhoneMenu.tsx` and `LanguageSwitch.tsx`
- [X] T084 [P] [US3] Implement `apps/storefront/src/components/layout/Newsletter.tsx` and `WhatsAppButton.tsx` (`WhatsAppButton.tsx` removed, Adel, 13 Dec 2026)
- [X] T085 [US3] Implement `apps/storefront/src/components/layout/Footer.tsx`
- [X] T086 [US3] Create `apps/storefront/src/app/[locale]/layout.tsx` (fonts, `lang`/`dir`, hreflang, top bar, header, footer, WhatsApp) and `src/app/[locale]/page.tsx` (empty main area)
- [X] T087 [P] [US3] Create `apps/storefront/src/app/[locale]/coming-soon/page.tsx`, `src/app/[locale]/not-found.tsx` and the English `src/app/not-found.tsx`
- [X] T088 [US3] Add the Playwright job (browsers cached, build then `next start`) to `.github/workflows/ci.yml`
- [X] T089 [US3] Add `apps/storefront/.env.example` with every storefront variable from `contracts/environment.md`
- [X] T090 [US3] ⏸ Adel: review the Arabic in `apps/storefront/src/messages/ar.json`; apply his corrections
- [X] T091 [US3] ⏸ Adel: approve header, footer and phone menu at phone and desktop in both languages (spec SC-013); note the approval date in `docs/homepage-design.md`

**Checkpoint**: PR 3 complete. The shell works in English and Arabic.

---

## Phase 6: User Story 4 - A visitor browses the homepage (Priority: P2) · PR 4

**Goal**: hero, sale banner, category sections, the proposed new spots and "Picked for you" (FR-027 to FR-031, FR-037 to FR-039).

**Independent Test**: quickstart Phase 4: compare each section with the approved design in both languages, with and without reduced motion.

### Gates

- [X] T092 [US4] ⏸ Adel: show samples of the hero, sale banner, Rooms grid with 3, 5 and 6 cards, Storage, Textiles & Decor, Picked for you, and the Mattresses banner and "For the table"; he picks whether each new spot stays and where. Record in `docs/homepage-design.md`
- [X] T093 [US4] ⏸ Adel: ask admin-editable or fixed for every item in these sections; record in `docs/content-model.md`

### Tests for User Story 4 ⚠️ write first

- [X] T094 [P] [US4] Content test `apps/storefront/src/content/home.test.ts`: `home.ts` passes the zod schema and every image path exists in `public/` (data-model.md Homepage content, `contracts/content-source.md`)
- [X] T095 [P] [US4] Dates test `apps/storefront/src/lib/dates.test.ts`: sale shows through the end date and is gone from 00:00 the next day, Egypt time, around midnight; null end date → always shows with no date text (data-model.md Homepage content `sale.endDate`, FR-029)
- [X] T096 [P] [US4] Hero test `apps/storefront/src/components/home/Hero.test.tsx`: 4 slides, only the first has `priority`, counter 01/04, advances on the timer, pauses when the tab is hidden, still with reduced motion
- [X] T097 [P] [US4] SaleBanner test `apps/storefront/src/components/home/SaleBanner.test.tsx`: 3 photos and copy, end date text only when set; with a past end date the banner and the TopBar sale line are not rendered; static with reduced motion
- [X] T098 [P] [US4] CardSection test `apps/storefront/src/components/home/CardSection.test.tsx`: 0 cards hides the section; 1 to 8 cards render with captions and links; piece count shown only when above zero; missing photo or Arabic name falls back (FR-030, FR-043)
- [X] T099 [P] [US4] FeatureBanner test `apps/storefront/src/components/home/FeatureBanner.test.tsx`: one photo, one line, a link to Mattresses, both languages (only if kept in T092)
- [X] T100 [P] [US4] PickedForYou test `apps/storefront/src/components/home/PickedForYou.test.tsx`: name, material, price "EGP 48,000" / "48,000 ج.م"
- [X] T101 [P] [US4] Homepage test `apps/storefront/src/app/[locale]/page.test.tsx`: section order matches `docs/homepage-design.md`; every image has alt text in both languages (FR-037)
- [X] T102 [P] [US4] Playwright `apps/storefront/e2e/home-part1.spec.ts`: sale banner grows from inset to full width on scroll; the hero and sale slideshows pause and play again (Adel, 11 Dec 2026); reduced motion stops every movement; visual snapshots of each section at 375 and 1440 px in en and ar (the pinned header left out of them; the solid header gets its own snapshots: Adel, 11 Dec 2026)
- [X] T103 [P] [US4] Playwright `apps/storefront/e2e/lcp.spec.ts`: on throttled mobile the hero image is the LCP element and LCP < 2.5 s (SC-003); runs first and on its own (speed projects in `playwright.config.ts`, Adel, 11 Dec 2026)

### Implementation for User Story 4

- [X] T104 [US4] Extend `apps/storefront/src/content/schema.ts` and `home.ts` with top bar, hero, sale, pickedForYou and reviews per `contracts/content-source.md` and data-model.md Homepage content (`sale.endDate` nullable)
- [X] T105 [P] [US4] Copy the placeholder photos used by these sections from `design/img/` to `apps/storefront/public/img/` and list any new ones in `design/PHOTO-SOURCES.md`
- [X] T106 [P] [US4] Implement `apps/storefront/src/lib/dates.ts` (Egypt-time day logic with the clock passed in, research R13)
- [X] T107 [P] [US4] Implement `apps/storefront/src/components/home/Hero.tsx`
- [X] T108 [P] [US4] Implement `apps/storefront/src/components/home/SaleBanner.tsx` and the sale-line rule in `src/components/layout/TopBar.tsx`
- [X] T109 [P] [US4] Implement `apps/storefront/src/components/home/CardSection.tsx` (head row, grid for any count, captions, fallbacks)
- [X] T110 [P] [US4] Implement `apps/storefront/src/components/home/FeatureBanner.tsx` (Mattresses banner, if kept)
- [X] T111 [P] [US4] Implement `apps/storefront/src/components/home/PickedForYou.tsx`
- [X] T112 [US4] Compose the sections in `apps/storefront/src/app/[locale]/page.tsx` in Adel's order, reading categories by `homeSection` (rooms, storage, table, textiles_decor, mattress_banner; data-model.md D3) from the content source
- [X] T113 [US4] Add the homepage section-key enum `apps/storefront/src/content/sections.ts` holding only the sections Adel kept in T092
- [X] T114 [US4] Add a Lighthouse CI (or LCP check) step for the homepage to `.github/workflows/ci.yml`
- [X] T115 [US4] ⏸ Adel: approve the visual snapshot baselines in `apps/storefront/e2e/__snapshots__/`
- [X] T116 [US4] ⏸ Adel: review new Arabic copy in `apps/storefront/src/messages/ar.json` and `src/content/home.ts`
- [X] T117 [US4] Confirm storefront coverage ≥ 99% and 100% for `src/lib/format/price.ts`
- [X] T118 [US4] ⏸ Adel: approve these sections on desktop and phone in both languages; note the approval date in `docs/homepage-design.md`

**Checkpoint**: PR 4 complete. Homepage part 1 is approved.

---

## Phase 7: User Story 5 - A visitor books a free consultation and finds the showroom (Priority: P2) · PR 5

**Goal**: made-to-measure banner, designer spread, booking drawer, showroom, reviews (FR-032 to FR-036, FR-038).

**Independent Test**: quickstart Phase 5: drawer from every link, empty/bad/valid submits in both languages; reviews with 0, 1 and many.

### Gates

- [X] T119 [US5] ⏸ Adel: show samples of the made-to-measure banner, designer spread, booking drawer and showroom, and 2 to 3 quiet layouts for the reviews section; record picks in `docs/homepage-design.md`
- [X] T120 [US5] ⏸ Adel: ask admin-editable or fixed for every item in these sections; record in `docs/content-model.md`

### Tests for User Story 5 ⚠️ write first

- [X] T121 [P] [US5] Phone test `apps/storefront/src/lib/phone.test.ts`: accepts 10/11/12/15 prefixes with `+20`, `0020`, leading 0, spaces, dashes; rejects other prefixes and lengths; returns E.164 (data-model.md Consultation request.mobile, research R14)
- [X] T122 [P] [US5] Booking days test in `apps/storefront/src/lib/dates.test.ts`: the next 12 days from tomorrow without Fridays, Egypt time; times 11:00, 13:00, 15:00, 17:00, 19:00 (data-model.md Consultation request.day, .time) (Adel, 13 Dec 2026: Fridays included, times shown as am/pm, 14 days shown as two weeks of seven)
- [X] T123 [P] [US5] BookingDrawer test `apps/storefront/src/components/booking/BookingDrawer.test.tsx`: opens from every "Book a free consultation" link; focus trapped; closes on Escape, the dimmed background and Close; name and valid mobile required; email optional but validated; messages in both languages; thank-you shows first name, place, day, time and mobile; no network request (data-model.md Consultation request fields, FR-033, FR-034)
- [X] T124 [P] [US5] MadeToMeasure and DesignerSpread tests `apps/storefront/src/components/home/MadeToMeasure.test.tsx` and `DesignerSpread.test.tsx`: photo + one line only; quote, text, button
- [X] T125 [P] [US5] Showroom test `apps/storefront/src/components/home/Showroom.test.tsx`: title, line, photo, address and hours from the content source in both languages (Adel, 11 Dec 2026: admin content, not settings); an empty address or hours is left out
- [X] T126 [P] [US5] Reviews test `apps/storefront/src/components/home/Reviews.test.tsx`: hidden with 0, renders 1 and many, long text wraps, Arabic reviews `dir="rtl"`, names or initials only (data-model.md Review, FR-036)
- [X] T127 [P] [US5] Playwright `apps/storefront/e2e/home-part2.spec.ts`: full-page en and ar at 375 and 1440 px; booking a consultation completes in at most 4 steps with only the required answers (SC-012); `e2e/links.spec.ts` passes on the full homepage; reduced motion → nothing moves anywhere; keyboard-only walk reaches every link and button with visible focus; axe clean (SC-004, SC-007, SC-012). The axe check with the drawer open was removed (Adel, 12 Dec 2026): it failed now and then during the top bar's fade; the homepage itself is still checked in `e2e/responsive.spec.ts`

### Implementation for User Story 5

- [X] T128 [P] [US5] Implement `apps/storefront/src/lib/phone.ts` and the booking-day functions in `src/lib/dates.ts`
- [X] T129 [P] [US5] Implement `apps/storefront/src/components/home/MadeToMeasure.tsx` and `DesignerSpread.tsx`
- [X] T130 [US5] Implement `apps/storefront/src/components/booking/BookingDrawer.tsx`, `DayPicker.tsx` and `fields.tsx`, opened from a shared provider in `src/components/booking/BookingProvider.tsx`
- [X] T131 [P] [US5] Implement `apps/storefront/src/components/home/Showroom.tsx` (address and hours from the site content)
- [X] T132 [P] [US5] Implement `apps/storefront/src/components/home/Reviews.tsx` reading placeholder reviews from the content source
- [X] T133 [US5] Add these sections to `apps/storefront/src/app/[locale]/page.tsx` in the order of `docs/homepage-design.md` (reviews just before the footer)
- [X] T134 [P] [US5] Copy their placeholder photos to `apps/storefront/public/img/` and update `design/PHOTO-SOURCES.md`
- [X] T135 [US5] Audit every animated component for `prefers-reduced-motion` (FR-038) in `apps/storefront/src/components/`
- [X] T136 [US5] ⏸ Adel: review the Arabic of the new copy in `apps/storefront/src/messages/ar.json` (Adel, 12 Dec 2026: accepted for now; wording changes later, including the designer section, which says both مصممتنا and مصممنا)
- [X] T137 [US5] ⏸ Adel: time one real booking on his phone; record the time in `specs/001-store-foundation/checklists/success-criteria.md` (SC-012)
- [X] T212 [US5] Take mobiles from outside Egypt in the booking drawer (Adel, 12 Dec 2026, option C): a country code list before the field in `apps/storefront/src/components/booking/CountryCode.tsx`, Egypt first, then a short list, then "Other countries", which loads every other country on demand (codes from `libphonenumber-js`); the field keeps digits only (option A, `mobileDigits`); a number from outside Egypt must have a length its country uses (`mobileLengthFits`), and the field takes no more digits than a number can have (`mobileInput`, `longestNumber`); `mobileNumber` and the lists in `apps/storefront/src/lib/phone.ts`; tests in `src/lib/phone.test.ts`, `src/components/booking/BookingDrawer.test.tsx`, `BookingDrawer.offline.test.tsx` and `e2e/home-part2.spec.ts`
- [X] T213 [US5] ⏸ Adel: approve the look of the country code list in the booking drawer, in both languages on his phone, including picking "Other countries" (whether the list opens again by itself depends on the phone's browser). The approved drawer pictures (`apps/storefront/e2e/__snapshots__/{en,ar}/drawer-{375,1440}.png`) stop above the mobile field, so they did not change (Adel, 12 Dec 2026: approved)

**Checkpoint**: the second half of the homepage works on the content file.

---

## Phase 8: User Story 6 - The owner's categories and collections drive the storefront (Priority: P2) · PR 5

**Goal**: categories come from the admin with photos and Arabic names, with the saved-copy fallback (FR-040 to FR-043, SC-005, SC-006). Collections and the "N pieces" counts wait for feature 002 (Adel, 11 Dec 2026).

**Independent Test**: create, reorder, hide and delete a category in the admin; check homepage, nav, footer in both languages; stop the backend and reload.

### Tests for User Story 6 ⚠️ write first

- [X] T138 [P] [US6] Module test `apps/backend/src/modules/category-media/__tests__/service.spec.ts` (`moduleIntegrationTestRunner`): create, update, delete a `CategoryImage` with `CategoryImage.url`, `CategoryImage.file_id`, `CategoryImage.alt_en`, `CategoryImage.alt_ar` per data-model.md D2
- [X] T139 [P] [US6] Integration test `apps/backend/integration-tests/http/category-media.spec.ts`: an image linked to a category comes back on the Store API read used by the storefront (`contracts/store-api.md`); deleting the category removes the link
- [X] T140 [P] [US6] Integration test `apps/backend/integration-tests/http/admin-categories.spec.ts`: through the Admin API create a room with photo, `ar-EG` name, caption (`ProductCategory.description`) and `ProductCategory.metadata` `home_section`; reorder (`ProductCategory.rank`), hide (`ProductCategory.is_active`), delete; the Store API reflects each change
- [X] T141 [P] [US6] Catalogue reader test `apps/storefront/src/lib/catalog/navigation.test.ts` (fake timers, fake fetch): sends the publishable key and `x-medusa-locale`; validates with zod (invalid → failure); sorts by rank at each level; unknown `home_section` → null; fresh copy for 5 min; refetch after TTL; 2.5 s timeout counts as down; on failure returns the last good copy, else "unavailable"; logs once per outage (research R11, data-model.md state transitions)
- [X] T142 [P] [US6] Section fallback test `apps/storefront/src/app/[locale]/page.fallback.test.tsx`: with "unavailable", category cards and links are left out of the homepage, header and footer and every other section renders (FR-042)
- [X] T143 [P] [US6] Source scan test `apps/storefront/src/content/no-categories.test.ts`: after this phase the storefront source contains no list of category handles or names (FR-042)
- [X] T144 [P] [US6] Playwright `apps/storefront/e2e/catalogue.spec.ts` against a running backend: a category created through the Admin API appears on homepage, nav and footer in en and ar after the cache expires (test TTL via setting); stop the backend → page renders from the saved copy; restart the storefront with the backend stopped → cards and links left out, rest of the page shows

### Implementation for User Story 6

- [X] T145 [US6] Create the `category_media` module in `apps/backend/src/modules/category-media/` (`models/category-image.ts` with data-model.md `CategoryImage.url`, `.file_id`, `.alt_en`, `.alt_ar`; `service.ts`; `index.ts`) and generate its migration
- [X] T146 [US6] Create the module link `apps/backend/src/links/category-image.ts` (ProductCategory 1-to-1); the collection link comes with collections in feature 002
- [X] T147 [US6] Register the module and the S3 file provider (R2, from `S3_*`; local file provider when unset) in `apps/backend/src/config/modules.ts`, with tests added to `src/config/__tests__/modules.unit.spec.ts`
- [X] T148 [US6] Expose the linked image on the Store API: allow the image relation in `fields` through `apps/backend/src/api/middlewares.ts`, or if Medusa refuses linked fields there, add `apps/backend/src/api/store/navigation/route.ts`; update `contracts/store-api.md` to match
- [X] T149 [US6] Admin API routes for the widget: `apps/backend/src/api/admin/category-images/route.ts` (upload via the file module, set, delete) with validation
- [X] T150 [US6] Admin widget `apps/backend/src/admin/widgets/category-image.tsx` on the category detail page: upload/replace/remove photo, EN/AR alt text, and a select for `metadata.home_section` (data-model.md D3)
- [X] T151 [US6] Widget tests `apps/backend/src/admin/widgets/__tests__/category-image.unit.spec.tsx` (Jest + Testing Library): upload, replace, remove, section select
- [X] T152 [US6] Add the S3 variables to `apps/backend/.env.example`
- [X] T153 [US6] Implement `apps/storefront/src/lib/catalog/navigation.ts` (`productCount` stays 0 until feature 002, `contracts/store-api.md`; server-only, `@medusajs/js-sdk` 2.23.2, zod, TTL + last good copy + timeout + log once) and `src/lib/catalog/schema.ts`
- [X] T154 [US6] Switch the header, phone menu, footer and homepage card sections to `src/lib/catalog/navigation.ts`; homepage renders per request (`await connection()`) in `apps/storefront/src/app/[locale]/page.tsx` and `layout.tsx`
- [X] T155 [US6] Delete the `categories` key from `apps/storefront/src/content/home.ts`, `schema.ts` and `source.ts`
- [X] T156 [US6] Add `MEDUSA_BACKEND_URL` and `MEDUSA_PUBLISHABLE_KEY` handling to `apps/storefront/src/lib/env.ts` and `.env.example`
- [X] T157 [US6] Add a CI job in `.github/workflows/ci.yml` that seeds the backend and runs `apps/storefront/e2e/catalogue.spec.ts` against it
- [X] T158 [US6] ⏸ Adel: in the admin, set photos, captions, Arabic names and homepage sections for the starting categories (or approve the agent doing it with the placeholder photos); create Bookcases in Living and Shoe cabinets in Entrance as child categories (D6, shop structure A)
- [X] T159 [US6] Confirm coverage ≥ 99% in `apps/backend/coverage/` and `apps/storefront/coverage/`; fix gaps with real tests only
- [X] T160 [US6] Run `specs/001-store-foundation/quickstart.md` Phase 5 by hand, including backend-stopped checks

### PR 5 close-out

- [X] T161 [US6] Full-page review: section order, spacing and motion against `docs/homepage-design.md` at 375, 768, 1440 and 2560 px in both languages
- [X] T162 [P] [US6] Update `docs/content-model.md` with every answer from T093, T120 and the catalogue items
- [X] T163 [P] [US6] Update `docs/homepage-design.md` with the final section order and any new design choices
- [X] T164 [P] [US6] Check `design/PHOTO-SOURCES.md` lists every photo in `apps/storefront/public/img/` (add a test `apps/storefront/src/content/photo-sources.test.ts` that compares the two)
- [X] T165 [US6] List improvements over the mockup for Adel in the PR description and in `docs/homepage-design.md`
- [X] T166 [US6] Run the whole test suite with coverage locally; no skipped tests
- [X] T167 [US6] ⏸ Adel: approve the whole homepage on desktop and phone in both languages (SC-013); note it in `docs/homepage-design.md`
- [X] T168 [US6] ⏸ Adel: confirm the page still renders with the backend stopped and nothing moves with reduced motion (phase 5 "done when") (Adel, 12 Dec 2026: both checked on the desktop; the site log showed the backend refused and the saved copy served)

**Checkpoint**: PR 5 complete. The homepage is approved and driven by the admin.

---

## Phase 9: User Story 7 - The engineer runs the whole store from one portable package (Priority: P3) · PR 6

**Goal**: production images, one compose file, HTTPS, nightly backups and restore (FR-044 to FR-049).

**Independent Test**: quickstart Phase 6.

### Tests for User Story 7 ⚠️ write first

- [X] T169 [P] [US7] Smoke test `deploy/tests/smoke.test.ts` (Vitest): with the compose stack up, every service healthy; storefront 200; admin 200; Store API categories 200 through Caddy (also: the bare backend address goes to `/app`, and the shop's security headers)
- [X] T170 [P] [US7] Worker test in `deploy/tests/worker.test.ts`: the worker container does not serve `/app`; the server does (FR-046)
- [X] T171 [P] [US7] Env fail-fast test `deploy/tests/env.test.ts`: removing each required variable makes that container exit with a message naming it (FR-047) (`docker compose` itself refuses to start without a required setting of `deploy/.env`, naming it; each image's entrypoint does the same for its own settings, tested with `docker run`; `deploy/.env.example` lists every setting the compose file reads)
- [X] T172 [P] [US7] Backup test `deploy/tests/backup.test.ts` against Postgres and an S3 test server: produces a valid gzip dump with a dated name; deletes objects older than 30 days (back-dated objects) and keeps newer ones; `restore.sh` into an empty database gives the same row count in every table (SC-009) (an S3 test server in place of MinIO, which no longer publishes images: rclone's own `rclone serve s3`, research R15)
- [X] T173 [P] [US7] Image test `deploy/tests/images.test.ts`: both images build for amd64 and arm64 and run as a non-root user (each machine checks the images it built; CI's deploy job runs on amd64 and arm64 machines, research R15; also: no `.env` file in any image, no test secret in any layer's history)

### Implementation for User Story 7

- [X] T174 [P] [US7] Create `apps/storefront/Dockerfile` (multi-stage, `node:24.23.0-bookworm-slim`, standalone output, user `node`)
- [X] T175 [P] [US7] Create `apps/backend/Dockerfile` (multi-stage, `medusa build`, production install, user `node`) and `apps/backend/docker-entrypoint.sh` (checks required env, runs `db:migrate` only when `WORKER_MODE=server`, then `medusa start`) Add a `.dockerignore` that keeps every `.env*` file (including the committed `.env.test`) out of the image. (the build context is the repository root, for the lockfile, so the ignore file is the root `.dockerignore`, which keeps every `.env*` out of both images; the entrypoint also checks `REDIS_URL` and the S3 settings, which deploy needs)
- [X] T176 [P] [US7] Create `apps/storefront/docker-entrypoint.sh` (checks required env, starts `server.js`)
- [X] T177 [US7] Create `deploy/docker-compose.yml`: caddy, storefront, medusa-server, medusa-worker, postgres, redis, backup; named volumes; health checks; images from GHCR by `IMAGE_TAG` (the backup image is built on the server by `docker compose`, research R15)
- [X] T178 [P] [US7] Create `deploy/Caddyfile` with `SITE_HOST` and `BACKEND_HOST` site blocks and automatic HTTPS; the backend's block serves the admin at `/app` and the API, and sends its bare address to `/app` (Adel, 13 Dec 2026, option B)
- [X] T179 [P] [US7] Create `deploy/backup/Dockerfile` (postgres 16 client, rclone, supercronic), `deploy/backup/backup.sh`, `deploy/backup/restore.sh`, with `BACKUP_SCHEDULE` and `BACKUP_KEEP_DAYS` (research R15) (no crontab file: the schedule comes from `BACKUP_SCHEDULE`)
- [X] T180 [US7] Create `deploy/.env.example` documenting every variable from `contracts/environment.md` (FR-049)
- [X] T181 [US7] Add security headers in `apps/storefront/next.config.ts` per `contracts/routes.md` "Every response", with a test in `apps/storefront/src/headers.test.ts` (also checked in Playwright, `e2e/shell.spec.ts`, and through Caddy, `deploy/tests/smoke.test.ts`)
- [X] T182 [US7] Add a `deploy` job to `.github/workflows/ci.yml`: build both images, start the stack with an S3 test server, run `deploy/tests` (GitHub's amd64 and arm64 machines, each building both images natively, research R15)
- [X] T183 [US7] Add `pnpm test:deploy` to root `package.json` and `deploy/vitest.config.ts`
- [X] T184 [US7] Write the local-run section of `deploy/README.md` (quickstart Phase 6)
- [X] T185 [US7] Run `specs/001-store-foundation/quickstart.md` Phase 6 on a laptop: storefront and admin through Caddy, manual backup lands in the bucket (15 Dec 2026, with the test settings of `deploy/README.md`: storefront in both languages, admin sign-in through Caddy, a manual backup in the bucket)
- [X] T186 [US7] Check memory use of all 7 containers fits the 12 GB free server with headroom; note it in `deploy/README.md` (about 0.55 GB for all 7 at rest, 15 Dec 2026)
- [X] T187 [US7] Confirm no secret is in any image layer or committed file (`docker history`, repo scan) (repository scan: only throwaway test values in `apps/backend/.env.test` and `deploy/tests/stack.env`)
- [X] T188 [US7] ⏸ Adel: create the R2 backup bucket and access keys (values go only in the server's `deploy/.env`), or approve the agent doing it with his account (Adel, 15 Dec 2026, option A: he creates them himself at the start of phase 7, with the photo storage, from the step list of T197). Done 15 Dec 2026: buckets `store-media` (public r2.dev address, now the `PHOTO_URL` repository variable) and `store-backups`, and the `casamia-server` key, kept by Adel until the server's `deploy/.env` exists. The first key's two values were not kept, so it was replaced the same day and typed straight into the server's `deploy/.env`; it writes to and deletes from both buckets (checked 15 Dec 2026, so old backups can be deleted)
- [X] T208 [US7] Dropped (Adel, 13 Dec 2026, option B: the admin is served by the backend at `/app`, on the API's address, so the panel's own host is the API). Was: make the admin photo panel (`apps/backend/src/admin/widgets/category-image.tsx`) call the dashboard's backend address (`__BACKEND_URL__`, or `@medusajs/js-sdk` with session auth) instead of its own host, so it loads and saves when the admin and the API are on separate hosts (`ADMIN_HOST`, `API_HOST`); with a test (code review of 12 Dec 2026, finding 3)
- [X] T209 [US7] Pass `PHOTO_URL` to the storefront image build as a build argument (`next.config.ts` reads it when the site is built) and fail the build without it; one media address for every environment, or one image per environment. An internal address such as `http://medusa-server:9000/static` is refused by `apps/storefront/src/lib/photos.ts` (code review of 12 Dec 2026, finding 4) (the image build stops without it; `photos.ts` refuses an address without a dot other than `localhost`)
- [X] T210 [US7] ⏸ Adel: decide whether staging gets the placeholder catalogue, and whether it may run only once per database (a marker is a data-model change). If staging gets it, copy `apps/backend/src/scripts/seed-data/photos/` into the backend image: `medusa build` compiles only the code (code review of 12 Dec 2026, findings 5 and 6) (Adel, 13 Dec 2026: staging matches production, so it gets only the seed; the placeholder catalogue stays a development tool and its photos stay out of the image)
- [ ] T215 [US7] Alerts (Adel, 13 Dec 2026; review of 12 Dec 2026, P3): `deploy/backup/backup.sh` calls `BACKUP_PING_URL` (a free Healthchecks.io-style check) after each good run, so a missed run emails Adel; the backup test (T172) proves it calls the address on success only. ⏸ Adel: create the check and a free uptime check on `/en` and the backend's `/health`, with his email; note both in `deploy/README.md`. Moved to when the domain is bought, with T214 (Adel, 15 Dec 2026)
- [X] T216 [US7] The seed sets up the starting categories, delivery zones and Arabic names once per database (Adel, 13 Dec 2026, option B; data model review #5, code review C11): its first run saves `seeded_at` in the store's metadata; later runs only make sure the owner's login, the API key, the Egypt region and the workshop exist. A database set up before the note existed (the Egypt region is there, the note is not) gets the note and nothing else (code review of 15 Dec 2026: only when it also has a category or a delivery set; a hand-made Egypt region alone is set up as new; a region made again becomes the store's default). Integration test in `apps/backend/integration-tests/http/seed-idempotent.spec.ts`: after a first run, delete a starting category, a delivery zone and an Arabic name, run the seed again: they stay deleted, the note keeps its first date, SC-008's counts still hold on a new database, and a deleted API key or owner login is made again (the region step runs after the note, so a first run that stopped half-way is finished by the next one; tested)

**Checkpoint**: PR 6 complete. The whole store runs from one package.

---

## Phase 10: User Story 8 - The team sees the store on a staging address (Priority: P3) · PR 7

**Goal**: multi-arch images on GHCR, open but not-indexed staging over HTTPS, move guide (FR-050 to FR-054).

**Independent Test**: quickstart Phase 7.

### Tests for User Story 8 ⚠️ write first

- [X] T189 [P] [US8] Workflow test: actionlint on `.github/workflows/images.yml` in CI, plus `scripts/images-workflow.test.ts` asserting it runs only on push to `main`, builds `linux/amd64,linux/arm64` and tags `sha-<short>` and `main` (8 checks of the parsed file; actionlint already lints every workflow file in the `ci` job)
- [X] T190 [P] [US8] Robots test `apps/storefront/src/app/robots.test.ts`: `SITE_INDEXABLE=false` → `Disallow: /`, robots meta `noindex, nofollow` and `X-Robots-Tag` header; `true` → allowed (also in the browser, `e2e/shell.spec.ts`: robots.txt, header and meta tag)
- [X] T191 [P] [US8] Post-deploy check `deploy/tests/post-deploy.test.ts` (run with `STAGING_URL`): valid HTTPS certificate, `/en` and `/ar` 200, admin sign-in page 200, security headers and `X-Robots-Tag: noindex` present, no password prompt (FR-053, FR-054) (`pnpm test:deploy` runs the same checks against the test stack, with Caddy's local authority; `STAGING_BACKEND_URL` overrides the backend's address, `https://api.<host>` by default)
- [X] T192 [P] [US8] Manifest check `deploy/tests/manifest.test.ts`: `docker buildx imagetools inspect` of both images lists `linux/amd64` and `linux/arm64` (run by `images.yml` after each push, on the tag it published, and by `pnpm test:post-deploy`; left out of `pnpm test:deploy`, which runs before anything is published)

### Implementation for User Story 8

- [X] T193 [US8] Create `.github/workflows/images.yml` (push to `main`: QEMU, buildx, `build-push-action`, GHCR login with `GITHUB_TOKEN`, tags SHA and `main`, research R16) (the storefront is built with the repository variable `PHOTO_URL`; the workflow stops, naming it, while it is missing; build caches in GitHub Actions)
- [X] T194 [US8] Implement `apps/storefront/src/app/robots.ts`, the robots metadata in `src/app/[locale]/layout.tsx` and the `X-Robots-Tag` header in `next.config.ts` from `SITE_INDEXABLE` (the header is set by `src/proxy.ts` for each visit, not in `next.config.ts`, whose headers are fixed at build: one image serves staging and the live shop; `robots.ts` waits for the visit; research R16)
- [X] T195 [US8] Add the full Playwright + axe suite against the built storefront and backend (compose) to `.github/workflows/ci.yml` (FR-051) (the `e2e` job already ran the full Playwright + axe suite against the built storefront; since phase 7 the backend is built too and started from its build, as its image does; the production image itself, which needs Redis and S3, runs in the `deploy` job)
- [X] T196 [US8] Add `pnpm test:post-deploy` to root `package.json` (with `deploy/vitest.post-deploy.config.ts`)
- [X] T197 [US8] Complete `deploy/README.md`: a short step list for Adel to create the Cloudflare R2 storage spaces (backups and photos) and their keys (T188), create the Oracle Always Free A1 instance, install Docker, open ports 80/443, copy `deploy/` and `.env`, pull and start, restore a backup, move to another host in under an hour (FR-052, SC-010) ("Staging on the free Oracle server", "Moving to another server", "The photo address")
- [X] T198 [US8] ⏸ Adel: create the Oracle instance and give access, or follow `deploy/README.md` himself; set the staging `.env` (`SITE_INDEXABLE=false`, sslip.io hosts). Done 15 Dec 2026: Adel made the server (Jeddah, 2 OCPU / 12 GB, Free Tier only) and gave SSH access; the agent opened the firewall, installed Docker and filled `.env`, with the R2 key typed in by Adel. README step 4 corrected (network wizard, firewall line, images public by themselves, idle stops)
- [X] T211 [US8] After the first staging deploy, run the seed in the backend container (no placeholder catalogue: T210); note the commands in `deploy/README.md` (code review of 12 Dec 2026, finding 5). Done 15 Dec 2026: the seed added 60 items (the store for Egypt, the 27 governorates, the 10 starting categories, the owner's login typed in by Adel); all 7 services healthy; one backup run by hand reached `store-backups`
- [ ] T214 [US8] Before the first real photo is uploaded, set the final media address (for example `media.` plus the domain) as `PHOTO_URL` and the file storage's public address, and write in `deploy/README.md` the one-off update for a later host change (`docs/decisions.md`, "Choices after the code review of 12 Dec 2026", photo addresses A)
- [X] T199 [US8] Deploy staging and run `STAGING_URL=https://<ip>.sslip.io pnpm test:post-deploy`. Done 15 Dec 2026: 9 of 9 passed against staging
- [X] T200 [US8] Time a restore-and-move rehearsal following `deploy/README.md`; record the time in the README. Done 15 Dec 2026: 1 min 15 s from the backup to a passing post-deploy check, the data whole (README, "Moving to another server")

**Checkpoint**: PR 7 user story complete. Staging serves the site.

---

## Phase 11: Polish & cross-cutting concerns · PR 7

- [X] T201 [P] Walk every success criterion SC-001 to SC-014 in `specs/001-store-foundation/spec.md` and note the test or check that proves each in `specs/001-store-foundation/checklists/success-criteria.md` (15 Dec 2026: every criterion with its test or check and where it runs; SC-004 on staging, SC-010, SC-013 and SC-014's staging half wait for the server)
- [X] T202 [P] Run `specs/001-store-foundation/quickstart.md` end to end on a clean clone; fix any step that fails (15 Dec 2026: phase 1 run on a clean clone; install, lint, typecheck and tests passed, and the build failed for want of the backend's settings, so the quickstart now gives the build CI's throwaway settings, and with them it passes. Phases 2–5 clash with the dev servers kept running here and phase 7 needs staging: still to run). Done 15 Dec 2026 (Adel paused the review site for it): phases 2–7 on a fresh clone with an empty database, the guide's own commands. Fixed: phase 2 also fills in `JWT_SECRET` and `COOKIE_SECRET`; phase 3 copies the storefront's `.env.example` to `.env.local` before `dev`; the browser tests moved from phase 3 to the end of phase 5 (before the placeholder catalogue the 8 screenshot tests cannot pass), with the build first, as CI runs them; `jq` added to the prerequisites. Then: backend 144 tests and storefront 687 at 100%, every browser test (143), `pnpm test:deploy` (85) and the staging check (9) passed
- [X] T203 [P] Re-check `docs/content-model.md`, `docs/homepage-design.md` and `design/PHOTO-SOURCES.md` are complete for everything in feature 001 — the content model gained the site title and description, the coming-soon and 404 pages, the phone menu words, the footer headings and the screen-reader names, all in code (option A, Adel, 15 Dec 2026); the design doc's footer item now points to the group columns; every photo in `design/img/` and the storefront is listed in `design/PHOTO-SOURCES.md`
- [X] T204 [P] Re-run the version check from research R2 (`npm view`) and take safe patch updates only if CI stays green; record versions in `specs/001-store-foundation/research.md` (15 Dec 2026: Next 16.5.1 with `@next/eslint-plugin-next` 16.5.1, Prettier 3.10.3; minor and major updates listed in R2 for their own PR)
- [X] T205 Security pass: dependency audit (`pnpm audit`), headers, no secrets, containers non-root; fix or list findings in the PR (15 Dec 2026: `pnpm audit` finds nothing in the storefront; 30 findings sit under the backend's Medusa packages (`tar` in its build tools, DOMPurify in its cloud plugin, `ajv` in its migration tooling) or the test and lint tools (`glob`, `minimatch`); DOMPurify is fixed in Medusa 2.24.1, a minor upgrade left for its own pull request; `tar` has no upstream fix yet. Headers checked in the browser, through Caddy and after a deploy; no secret in the changes; images run as non-root, `tests/images.test.ts`)
- [X] T206 Accessibility pass on staging: axe and a keyboard walk in both languages (SC-004). Done 15 Dec 2026, against staging, in English and Arabic: the repository's axe and keyboard tests (`responsive.spec.ts`: `/` and `/coming-soon` at the four widths and the open phone menu; `home-part2.spec.ts`: the keyboard walks of the page and of the booking drawer), plus axe on the 404 page at 375 and 1440 px, on every open desktop menu panel and on the open booking drawer, and keyboard walks of `/coming-soon` and the 404 page at 1440 px and of `/` and the open phone menu at 375 px: no serious or critical issue, every link and button reached with a visible outline. One note: with motion on, a line that fades in as it scrolls up into the screen (`.reveal`) is below 4.5:1 while it is still fading at the bottom edge; axe caught the showroom's intro line so behind the open drawer in English (2.0:1 at half opacity). The drawer alone, and the whole page with reduced motion, are clean. Lighthouse 13.8.0's accessibility score on staging: 100 for `/en` and `/ar`, on phone and desktop
- [X] T207 ⏸ Adel: final review of staging in both languages on his phone and his 2560 px screen; record open points in `specs/001-store-foundation/checklists/success-criteria.md`. Done 15 Dec 2026: approved, no open points

---

## Dependencies & execution order

### Phase dependencies

- **Setup (Phase 1) → Foundational (Phase 2) → US1 (Phase 3)**: all in PR 1, in that order.
- **Each later PR starts only after the previous PR is merged** (`docs/phases.md`): US2 → US3 →
  US4 → US5 + US6 → US7 → US8 + Polish.
- Inside a story: ⏸ gates first, then tests (failing), then implementation, then approvals.

### User story dependencies

- **US1 (P1)**: none.
- **US2 (P1)**: US1 (CI must run the backend tests).
- **US3 (P1)**: US1. Independent of US2: the header reads categories from the content file.
- **US4 (P2)**: US3 (layout, tokens, content source).
- **US5 (P2)**: US4 (page composition). Independent of US6.
- **US6 (P2)**: US2 (backend and seed) and US4 (card sections). Delivered in the same PR as US5.
- **US7 (P3)**: US2 and US3 (both apps exist).
- **US8 (P3)**: US7.

### Parallel opportunities

- Within each story, all test tasks marked [P] can be written in parallel.
- Data files T034/T035, Dockerfiles T174–T176, component implementations marked [P] touch
  different files and can run in parallel.
- US5 and US6 can be built in parallel inside PR 5 (different files; they meet only in `page.tsx`,
  T133 and T154, which run one after the other).

---

## Parallel example: User Story 3

```bash
# Write the failing tests together:
Task: "Proxy unit test apps/storefront/src/proxy.test.ts"
Task: "Messages test apps/storefront/src/messages/messages.test.ts"
Task: "RTL lint fixture test packages/eslint-config/test/rtl.test.ts"
Task: "Price formatter test apps/storefront/src/lib/format/price.test.ts"

# Then build independent pieces together:
Task: "Fill packages/design-tokens/src/tokens.ts and tokens.css"
Task: "Create apps/storefront/src/app/fonts.ts"
Task: "Write apps/storefront/src/messages/en.json and ar.json"
```

## Parallel example: User Story 6

```bash
Task: "Module test apps/backend/src/modules/category-media/__tests__/service.spec.ts"
Task: "Catalogue reader test apps/storefront/src/lib/catalog/navigation.test.ts"
Task: "Section fallback test apps/storefront/src/app/[locale]/page.fallback.test.tsx"
```

---

## Implementation strategy

### MVP first

1. PR 1 (Setup, Foundational, US1): the safety net every later change relies on.
2. Stop and validate: CI blocks each kind of failure.

### Incremental delivery

One PR per delivery phase, in order, each started in a fresh session with
`/speckit-implement Phase N only`, each merged by Adel before the next begins:
PR 2 store for Egypt → PR 3 bilingual shell → PR 4 homepage part 1 → PR 5 homepage part 2 and
admin-driven catalogue → PR 6 portable package → PR 7 staging.

---

## Notes

- [P] = different files, no dependency on an unfinished task.
- ⏸ gates are part of the work: never settle a visual, content or data choice alone.
- Data model changes beyond `data-model.md` (approved 5 Dec 2026) go back to Adel first.
- Never mention Cairo in brand copy; `Africa/Cairo` appears only as a time zone id in code.
- Commit in small steps; never skip, weaken or delete a test.
