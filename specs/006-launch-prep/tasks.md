---
description: "Task list for feature 006 – Launch prep"
---

# Tasks: Launch prep

**Input**: Design documents from `specs/006-launch-prep/` (plan.md, spec.md, research.md, data-model.md,
contracts/, quickstart.md)

**Tests**: REQUIRED (constitution V, CLAUDE.md), written with or before the code, in the same PR. Coverage ≥ 99%
per workspace, 100% on `apps/backend/src/lib/launch/clear-trial.ts` and `apps/backend/src/lib/person/`, which
can't be undone. No skipped, weakened or mocked-away tests, no coverage exclusions, no test-only code in the apps.

**Organization**: by user story, in the order of plan.md "Phases".

| Delivery phase (PR) | Task sections | Task IDs |
| --- | --- | --- |
| 1. Pages and the seller's details | Phase 1 Setup, Phase 2 Foundational, Phase 3 US1 | T001–T018 |
| 2. The order's terms | Phase 4 US2 | T019–T027 |
| 3. Permission and measuring | Phase 5 US4 | T028–T038 |
| 4. Found and shared | Phase 6 US5 | T039–T044 |
| 5. Opening the shop | Phase 7 US3 | T045–T057 |
| 6. A person's data | Phase 8 US8 | T058–T062 |
| 7. The whole shop, words and photos | Phase 9 US6, Phase 10 US7, Phase 11 Polish | T063–T075 |

Every PR also: takes the recommended option for each look, text and data question while Adel is away, after
looking at best practice, records it in `docs/decisions.md` and lists it in the PR with screenshots; records new
texts in `docs/content-model.md`; is reviewed by an agent with a fresh eye; merges when every check is green; never
touches staging.

## Format: `[ID] [P?] [Story] Description`

**[P]**: can run in parallel. **⏸ Adel**: only Adel can do it.

---

## Phase 1: Setup · PR 1

- [X] T001 [P] Record the spec's five clarifications and D44–D47 in `docs/decisions.md` ("Feature 006, decided while Adel was away") and add a "Feature 006" part to `docs/content-model.md`
- [X] T002 [P] Write `specs/006-launch-prep/checklists/lawyer.md`: each point of spec.md Assumptions "The law" with the article, what the shop does, the sentence of the page that rests on it, and the question to answer

---

## Phase 2: Foundational · PR 1

**⚠️ CRITICAL**: every later phase reads these parts.

- [X] T003 [P] Tests `packages/site-content/src/pages.test.ts`: contracts/pages.md and data-model.md D44 `page_*.title`, `page_*.parts.heading`, `page_*.parts.text` (both languages, lengths, 1 to 30 parts), `seller.name`, `seller.address`, `seller.phone`, `seller.email`, `seller.register`, `seller.tax` (each may be empty); `readText`: paragraphs, lists, links to a page or https only, everything else as plain text, markup never read as markup
- [X] T004 Implement `packages/site-content/src/pages.ts` (data-model.md D44 `page_*.title`, `page_*.parts.heading`, `page_*.parts.text`, `seller.name`, `seller.address`, `seller.phone`, `seller.email`, `seller.register`, `seller.tax`) and split `packages/site-content/src/parts.ts` into the homepage's parts and the pages', so each back office page lists its own
- [X] T005 [P] Tests `packages/site-content/src/pages-start.test.ts`: every "must say" of contracts/pages.md, the numbers equal to the code's constants, the same parts in both languages, every link opens a page of the site, no "Cairo"
- [X] T006 Write the nine pages' starting words in `packages/site-content/src/pages-start.ts`, English and Arabic (FR-001, FR-002, FR-036), with `PAGES_WRITTEN`

---

## Phase 3: User Story 1 - The shop's policies and help pages (Priority: P1) 🎯 MVP · PR 1

**Goal**: nine pages on the site, edited by the owner (FR-001 to FR-009, FR-036).

**Independent Test**: quickstart Phase 1.

### Tests ⚠️ write first

- [X] T007 [P] [US1] Integration test `apps/backend/integration-tests/http/site-pages.spec.ts`: contracts/pages.md "Store API" and "Back office": starting words with their day; a save changes version and day; `changed_meanwhile`; `content_missing` naming the part; the seller's details; `?of=pages`; the homepage's route unchanged; Sales and Workshop refused; no names in the store's answer
- [X] T008 [P] [US1] Page tests `apps/backend/src/admin/routes/__tests__/pages.unit.spec.tsx`: the list with who saved each last, a page edited, a part added, moved and removed, what is missing said beside its field, the seller's details
- [X] T009 [P] [US1] Component and page tests beside the code in `apps/storefront/src/components/page/` and `apps/storefront/src/app/[locale]/help/[page]/page.test.tsx`, `privacy/`, `terms/`: title, day, parts, lists and links in both languages; fees with "Free" and "Ask on WhatsApp"; the seller with something missing; "Questions?"; an unknown help page is the 404; the backend away
- [X] T010 [P] [US1] Playwright `apps/storefront/e2e/help.spec.ts`: each page from the footer in both languages at 375 and 1440 px, axe, no link of the footer to "coming soon"; and `apps/storefront/e2e/admin-pages.spec.ts`: quickstart Phase 1 steps 3–5

### Implementation

- [X] T011 [US1] Backend: `apps/backend/src/lib/site-content.ts` by list of parts, with `sitePages`, `GET /store/site-pages`, `?of=pages` on `/admin/site-content`, the access list
- [X] T012 [US1] Back office page `apps/backend/src/admin/routes/pages/page.tsx` with 005's editor (`apps/backend/src/admin/lib/site-content/`), the long text field with its hint
- [X] T013 [US1] Storefront reader `apps/storefront/src/content/pages.ts` with its saved copy, and the fees' reading
- [X] T014 [US1] The pages: `apps/storefront/src/app/[locale]/help/[page]/page.tsx`, `privacy/page.tsx`, `terms/page.tsx`, `apps/storefront/src/components/page/`, routes, messages, sitemaps (FR-024)
- [X] T015 [US1] Footer: the Help links' starting list (contracts/pages.md); return lines of the product page and the order's page link to Returns (FR-009)
- [X] T016 [P] [US1] The owner's guide `apps/backend/src/admin/README.md`: "Pages and the seller's details"
- [X] T017 [US1] Run quickstart Phase 1 by hand in both languages; screenshots for the PR
- [ ] T018 [US1] ⏸ Adel: the lawyer's list, and the seller's details typed in the back office

---

## Phase 4: User Story 2 - An order states its terms (Priority: P1) · PR 2

**Goal**: FR-010 to FR-012.

**Independent Test**: quickstart Phase 2.

- [x] T019 [P] [US2] Module test `apps/backend/src/modules/site-content/__tests__/service.spec.ts` (extend): data-model.md D45 `site_content_version.part`, `site_content_version.version`, `site_content_version.day`, `site_content_version.value`; rolled back and migrated again
- [x] T020 [P] [US2] Integration tests `apps/backend/integration-tests/http/order-terms.spec.ts`, and `store-place.spec.ts` (extend): data-model.md D46 `Order.metadata.terms` on a cash and an online order, the wording of the moment the button was pressed; each wording kept once, two orders at the same moment too; the starting words changed in the code; an older order has none; `GET /admin/site-content/versions/:id` for the Owner and Sales, not the Workshop
- [x] T021 [P] [US2] Email test `apps/backend/src/emails/__tests__/order-placed.unit.spec.tsx` (extend): "Good to know" for stock, made to order, both; the warranty; the seller with something missing; links in the order's language
- [x] T022 [P] [US2] Storefront tests: the line at checkout, its links in a new tab; Playwright `apps/storefront/e2e/checkout.spec.ts` (extend)
- [x] T023 [US2] `site_content_version` (data-model.md D45 `site_content_version.part`, `site_content_version.version`, `site_content_version.day`, `site_content_version.value`): model, migration, keeping it when an order is placed (`apps/backend/src/lib/order-terms.ts`), its route
- [x] T024 [US2] Write D46 `Order.metadata.terms` when the order is placed (`apps/backend/src/api/store/carts/[id]/place/route.ts` and the workflows under it)
- [x] T025 [US2] The email's "Good to know" and the seller in `apps/backend/src/emails/order-placed.tsx`
- [x] T026 [US2] The line at checkout; "Agreed to…" on the "Casamia order" panel with its words
- [x] T027 [US2] Run quickstart Phase 2 by hand; screenshots for the PR

---

## Phase 5: User Story 4 - Measuring, only with permission (Priority: P2) · PR 3

**Goal**: FR-013 to FR-020.

**Independent Test**: quickstart Phase 3.

- [x] T028 [P] [US4] Tests `apps/storefront/src/lib/measure/consent.test.ts`: data-model.md D47 read, written, 6 months, another question asked again, broken cookies read as no choice
- [x] T029 [P] [US4] Tests `apps/storefront/src/lib/measure/address.test.ts`: contracts/measuring.md: which pages are silent; `page_location` and `page_referrer` keep only what is listed; a search that looks like an email or a number
- [x] T030 [P] [US4] Tests `apps/storefront/src/lib/measure/google.test.ts` and `meta.test.ts`: nothing before a yes; each event's words, pieces and money; the switch that answers live; taking back removes their cookies
- [x] T031 [P] [US4] Component tests `apps/storefront/src/components/consent/`: the notice, "Choose", "Cookie choices", both languages, keyboard, no account set up
- [x] T032 [P] [US4] Playwright `apps/storefront/e2e/measuring.spec.ts`: SC-004 and SC-005 with Google and Meta answered by the test: first visit, decline, each yes alone, taking back, a cash and an online order counted once, the order's page silent, no private address or personal detail in anything sent, axe on the notice
- [x] T033 [US4] Settings `GA_MEASUREMENT_ID` and `META_PIXEL_ID` in `apps/storefront/src/lib/env.ts`, `.env.example` files, `deploy/docker-compose.yml` and the storefront's entrypoint check
- [x] T034 [US4] `apps/storefront/src/lib/measure/` (consent, address, google, meta, events)
- [x] T035 [US4] `apps/storefront/src/components/consent/` in the frame, "Cookie choices" in the footer and on Privacy
- [x] T036 [US4] The events where they happen: pages, piece, bag, checkout, order placed, booking, newsletter, search; the paying page drops its query; `Referrer-Policy: no-referrer` on the pages for one customer (`apps/storefront/src/headers.ts`)
- [x] T037 [P] [US4] `deploy/README.md` "Measuring (Adel)": making both accounts, which of their own switches to turn off, the two settings
- [x] T038 [US4] Run quickstart Phase 3 by hand; screenshots for the PR

---

## Phase 6: User Story 5 - Found and shared (Priority: P2) · PR 4

**Goal**: FR-021 to FR-025.

**Independent Test**: quickstart Phase 4.

- [x] T039 [P] [US5] Tests `apps/storefront/src/lib/seo.test.ts` (extend) and `share.test.ts`: contracts/search.md, row by row, in both languages: the piece's fee and returns for stock and made to order, no fee set, the shop's details with something missing, breadcrumbs; the preview's photo for each page
- [x] T040 [P] [US5] Playwright `apps/storefront/e2e/sharing.spec.ts`: every kind of public page has its own title, description and preview; the photo's address answers a JPEG under 300 KB; prices in the data equal the page's; private pages keep `noindex`; `robots.txt` unchanged
- [x] T041 [US5] `apps/storefront/src/lib/share.ts` and every public page's metadata
- [x] T042 [US5] `apps/storefront/src/lib/seo.ts`: shop, breadcrumbs, shipping, returns, on their pages
- [x] T043 [P] [US5] `deploy/README.md`: Google Search Console at the opening (Adel)
- [x] T044 [US5] Run quickstart Phase 4 by hand

---

## Phase 7: User Story 3 - The shop opens for real (Priority: P1) · PR 5

**Goal**: FR-026 to FR-032.

**Independent Test**: quickstart Phase 5.

- [x] T045 [P] [US3] Integration test `apps/backend/integration-tests/http/launch-check.spec.ts`: contracts/commands.md "launch-check": a shop with every fault planted shows each (SC-007), a ready one none; what can't be checked is said and never "ready"; no secret printed
- [x] T046 [P] [US3] Integration test `apps/backend/integration-tests/http/clear-trial.spec.ts`: every table of the database is in one list; `site_content_version` stays; trial orders of every kind (cash, online, refunded, returned, cancelled, with reviews), customers, bookings, sign-ups, example pieces beside real ones; counts shown; another word changes nothing; refusals; a failure half-way changes nothing; again: nothing to do; everything kept is equal, row by row (SC-008)
- [x] T047 [P] [US3] Integration test `apps/backend/integration-tests/http/move-photos.spec.ts`: pieces, looks, fabrics, categories, homepage, orders; other addresses untouched; again: nothing
- [x] T048 [P] [US3] Deploy tests `deploy/tests/commands.test.ts` and `old-address.test.ts`: each script on the running stack, the backup before clearing, the old address's redirect with path and language, the old backend still answering a payment notice
- [x] T049 [US3] `apps/backend/src/lib/launch/check.ts` and `apps/backend/src/scripts/launch-check.ts`
- [x] T050 [US3] `apps/backend/src/lib/launch/clear-trial.ts` and `apps/backend/src/scripts/clear-trial.ts` (data-model.md "Clearing the trial")
- [x] T051 [US3] `apps/backend/src/lib/launch/move-photos.ts` and `apps/backend/src/scripts/move-photos.ts`
- [x] T052 [US3] `deploy/launch-check.sh`, `deploy/clear-trial.sh`, `deploy/move-photos.sh`
- [x] T053 [US3] `OLD_SITE_HOST` and `OLD_BACKEND_HOST` in `deploy/Caddyfile`, `deploy/docker-compose.yml`, `deploy/.env.example`
- [x] T054 [US3] `deploy/README.md` "Opening the shop": the steps in order, who does each, and the way back (FR-031)
- [x] T055 [US3] Run quickstart Phase 5 on a copy of the development database
- [ ] T056 [US3] ⏸ Adel: the domain, the accounts, the alerts (001 T214, T215), and his word for staging
- [ ] T057 [US3] ⏸ Adel: opening the shop

---

## Phase 8: User Story 8 - A person asks what the shop knows about them (Priority: P3) · PR 6

**Goal**: FR-034, FR-035.

**Independent Test**: quickstart Phase 6.

- [X] T058 [P] [US8] Integration test `apps/backend/integration-tests/http/person.spec.ts`: data-model.md "Erasing a person": a person with something in every part, and another with the same mobile; the copy holds all of theirs and nothing of others; each refusal; after erasing, their email, mobile and name are in no column of any table (SC-011); reports equal before and after; a team member refused
- [X] T059 [P] [US8] Deploy test in `deploy/tests/commands.test.ts`: the file's rights, the typed email
- [X] T060 [US8] `apps/backend/src/lib/person/` and `apps/backend/src/scripts/person.ts`, `deploy/person.sh`
- [X] T061 [P] [US8] The owner's guide: "Someone asks about their data", with the 6 working days
- [X] T062 [US8] Run quickstart Phase 6

---

## Phase 9: User Story 6 - Fast and usable for everyone (Priority: P2) · PR 7

- [X] T063 [P] [US6] `apps/storefront/e2e/every-page.ts`: one list of every kind of public page, and a test that a route in no list fails
- [X] T064 [US6] Speed: `apps/storefront/e2e/lcp.spec.ts` on the whole list, with the notice open and with measuring on (SC-009)
- [X] T065 [US6] Accessibility: axe on the whole list in both languages at 375 and 1440 px; text at 200% without anything cut; an order placed with the keyboard only
- [X] T066 [US6] Fix what they find: the Looks page took 4 s and the sale page 2.5 s on a slow phone; the sale title's strip was 4 px short

---

## Phase 10: User Story 7 - Words and photos ready to replace (Priority: P3) · PR 7

- [X] T067 [P] [US7] `tools/words/`: a command that makes the sheet of words (one page, English beside Arabic, by page and email) from the site's and emails' messages and the starting words, with a test that no text is left out
- [X] T068 [P] [US7] `docs/photoshoot.md`: every photo to take, with place, shape, smallest size, number and content, and a test that every photo of `design/PHOTO-SOURCES.md` is covered
- [ ] T069 [US7] ⏸ Adel: the words read and the photos ordered

---

## Phase 11: Polish · PR 7

- [X] T070 What the earlier reviews left for the end. Done as T075 to T078. Left as they are, with why:
  - leaving a back office form with the browser's Back button doesn't ask first, as on the Looks page (PR #46);
  - a price the owner lowers on a delivered order doesn't always lower what its return is worth; the owner types the amount to
    refund, and never more than the order costs (PR #51);
  - a sold-out piece still gives its returns to search engines, which is true of it once back (PR #57).
- [X] T071 [P] `specs/006-launch-prep/checklists/success-criteria.md`: SC-001 to SC-011 with their evidence
- [X] T072 [P] `docs/tech-spec.md` and `docs/phases.md`: as built
- [X] T073 Run quickstart whole
- [ ] T074 ⏸ Adel: his review on his phone and his 2560 px screen, in both languages
- [X] T075 Done on 1 Jan 2027: on the built images saving takes 0.23 s with 1 piece and 0.33 s with 20 (at most 0.37 s), and the check 0.1 s, so nothing was changed. The task: measure on the built backend how long saving the address takes at checkout (`POST /store/carts/:id`, then `/check`; on the development backend 2.3–2.5 s, whatever the number of pieces) against the storefront's 2.5 s limit for a request (`apps/storefront/src/lib/catalog/pages.ts`); when it uses more than half of it, find what is slow or let changes of the bag wait longer, as placing does
- [X] T076 [P] The answer to "Place order" lost on its way (found in the review of PR #56): the order is placed, but checkout says it couldn't, and pressing again fails at saving the details. `apps/storefront/src/components/checkout/CheckoutScreen.tsx`: a bag that became an order opens the order's page; its tests, and Playwright with the answer cut off
- [X] T077 [P] From the homepage to `/en/looks` the browser logs "Cannot read properties of null (reading 'style')" (same review): find it, fix it, with a test that fails on any error a page throws
- [X] T078 [P] At 320 px the shop page is 9 px too wide (same review): add 320 px to the widths the tests check (WCAG 1.4.10)

---

## Dependencies & Execution Order

- PR 1 first. PR 2 needs it. PR 3, 4, 5 and 6 need only PR 1 (5's check also looks at what 3 set up). PR 7 last.
- Inside a story: tests, then the package, the backend, the storefront, the run by hand.

## Parallel Example: User Story 1

T007, T008, T009 and T010 are four separate test files; T016 can be written beside them.

## Implementation Strategy

**MVP**: PR 1: the links of the footer lead somewhere, and Paymob's and the lawyer's questions can start. Then PR 2,
which the law needs at opening, and the rest in order. Each PR leaves the shop working and could be the last one
before opening if Adel chooses, except 5, which the opening uses.
