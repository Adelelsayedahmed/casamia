---
description: "Task list for feature 005 – Back office"
---

# Tasks: Back office

**Input**: Design documents from `specs/005-back-office/` (plan.md, spec.md, research.md,
data-model.md, contracts/, quickstart.md)

**Prerequisites**: plan.md, spec.md, research.md, data-model.md (D36–D43 approved by Adel on
26 Dec 2026), contracts/

**Tests**: REQUIRED. The constitution (V) and CLAUDE.md ask for unit, integration, Playwright and
accessibility tests in the same PR, written with or before the code. In each story the test tasks
come first and must fail before the code they cover exists. Coverage ≥ 99% per workspace, 100% on
money code and on who may do what: `apps/backend/src/lib/access.ts`,
`apps/backend/src/api/checks/staff.ts`, `apps/backend/src/lib/order-stages.ts`,
`apps/backend/src/lib/return-rules.ts`, `apps/backend/src/lib/reports.ts`,
`apps/backend/src/workflows/return-request/`, plus the earlier features' money code as it is. Every
example of `contracts/money.md` is a test. Emails are read from Mailpit; Paymob is the stand-in. No
skipped, weakened or mocked-away tests, no coverage exclusions, no test-only code in the apps. When a
test cannot pass honestly, stop and ask Adel.

**Organization**: tasks are grouped by user story, in the order of the 8 pull requests of plan.md
"Phases": US3 (staff accounts) comes first, because every later page is built with its role; then
US1, US2, US4, US5, US6 and US7 in the spec's order.

## How the task sections map to delivery phases (one PR each)

`/speckit-implement Phase N only` means delivery phase N of plan.md. Do exactly these sections, then
stop, commit, push and open the PR:

| Delivery phase (PR)         | Task sections                                    | Task IDs  |
| --------------------------- | ------------------------------------------------ | --------- |
| 1. Staff accounts and roles | Phase 1 Setup, Phase 2 Foundational, Phase 3 US3 | T001–T025 |
| 2. Workshop stages          | Phase 4 US1                                      | T026–T050 |
| 3. Deliveries               | Phase 5 US2                                      | T051–T063 |
| 4. Consultations            | Phase 6 US4                                      | T064–T081 |
| 5. Homepage content         | Phase 7 US5                                      | T082–T096 |
| 6. Returns                  | Phase 8 US6                                      | T097–T114 |
| 7. Reports                  | Phase 9 US7                                      | T115–T122 |
| 8. Polish and staging       | Phase 10 Polish                                  | T123–T132 |

The spec, plan and design documents of `specs/005-back-office/` go in with PR 1, with the lines of
`docs/decisions.md` and `docs/content-model.md` recorded during `/speckit-specify`,
`/speckit-clarify` and `/speckit-plan`.

Every PR also:

- shows Adel the samples before building any page, panel or email it adds (⏸). While Adel is away
  (from 26 Dec 2026) the recommended option is taken instead, after looking at best practice, recorded
  in `docs/decisions.md` and listed in the PR with screenshots for their review;
- records every new text as admin or code in `docs/content-model.md`;
- adds its routes to `contracts/access.md`'s list and to the access test (T009);
- generates the migration of any new or changed table with `medusa db:generate` (run with the SMTP
  settings, 003's quickstart);
- passes CI with no skipped tests;
- never touches staging without Adel's word.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story (US1 … US7 from spec.md)
- **⏸ Adel**: a gate, see above.

## Path conventions

As in 004: `apps/backend/`, `apps/storefront/`, `packages/*`.

- Backend: unit tests `*.unit.spec.ts(x)` in `__tests__/` beside the code; module tests
  `src/modules/*/__tests__/service.spec.ts`; HTTP integration tests in
  `apps/backend/integration-tests/http/`; back office pages in `apps/backend/src/admin/routes/<page>/page.tsx`
  with their tests in `apps/backend/src/admin/routes/__tests__/`.
- Emails: `apps/backend/src/emails/`, tests in `apps/backend/src/emails/__tests__/`, texts in
  `apps/backend/src/emails/messages/en.json` and `ar.json`; sent from `apps/backend/src/lib/send-email.ts`.
- Storefront: tests `*.test.ts(x)` beside the code; browser tests in `apps/storefront/e2e/`, texts in
  `apps/storefront/src/messages/en.json` and `ar.json`.

---

## Phase 1: Setup (shared infrastructure) · PR 1

**Purpose**: the documents every phase adds to.

- [x] T001 [P] Add a "Feature 005" part to `docs/content-model.md` (002's columns) and a "The team" section to the owner's guide `apps/backend/src/admin/README.md`, extended by later phases (people and roles, stages, deliveries, consultations, homepage content, returns, reports)
- [x] T002 [P] Add to `apps/backend/integration-tests/accounts.ts` helpers that make a person of each role through the Team routes and sign in as them, and to `apps/storefront/e2e/admin.ts` the same for the browser tests

---

## Phase 2: Foundational (blocking prerequisites) · PR 1

**Purpose**: the log of who did what, which every later change writes to.

**⚠️ CRITICAL**: no user story work starts before this phase is done.

- [x] T003 [P] Module test `apps/backend/src/modules/team-change/__tests__/service.spec.ts`: data-model.md D38 `team_change.id` (prefix `tchg`), `team_change.what` (its six values), `team_change.about`, `team_change.action`, `team_change.from`, `team_change.to`, `team_change.by`, `team_change.created_at`; listed by `what` and `about`, oldest first; the service offers no update
- [x] T004 Add the module `apps/backend/src/modules/team-change/` (model per data-model.md D38 `team_change.id`, `team_change.what`, `team_change.about`, `team_change.action`, `team_change.from`, `team_change.to`, `team_change.by`; service; `index.ts`), register it in `apps/backend/src/config/modules.ts`, generate its migration, and add the shared workflow step `apps/backend/src/workflows/team-change/index.ts` that writes a line and takes it back when a later step fails
- [x] T005 [P] Unit test `apps/backend/src/lib/__tests__/who.unit.spec.ts` and implement `apps/backend/src/lib/who.ts`: the name shown for a user id (first and last name, or the email), also for a person switched off; "the shop" for none

**Checkpoint**: a change can say who made it.

---

## Phase 3: User Story 3 - Each person on the team has their own account (Priority: P1) 🎯 MVP · PR 1

**Goal**: people, roles and invitations; every admin route closed unless the role has it; the menu
follows; new passwords by email; the pause after five wrong passwords (FR-013 to FR-021).

**Independent Test**: quickstart Phase 1 steps 1–9: sign in as each role and try every page and every
route, by the menu and by a typed address.

### Gates

- [x] T006 [US3] ⏸ Adel (away: chosen for them and written in `docs/decisions.md`, 26 Dec 2026, for their review): samples of the Team page (the list, "Add a person", a role changed, switched off, an invitation still waiting), what a refused person sees, "The owner does this" on the order panel, and the Invitation and New password emails; then admin-or-code for each new text

### Tests for User Story 3 ⚠️ write first

- [x] T007 [P] [US3] Module test `apps/backend/src/modules/staff/__tests__/service.spec.ts`: data-model.md D36 `staff_member.id` (prefix `staff`), `staff_member.email` (unique, kept in lower case), `staff_member.role` (three values), `staff_member.status` (three values), `staff_member.user_id` (unique, empty while invited)
- [x] T008 [P] [US3] Unit test `apps/backend/src/lib/__tests__/access.unit.spec.ts`: each line of contracts/access.md: method and address against each role, ids and trailing slashes in the address, a longer address under a listed one refused unless listed, `HEAD` as `GET`, an unknown route refused to Sales and Workshop and open to the Owner, the routes closed for everyone
- [x] T009 [US3] Integration test `apps/backend/integration-tests/http/admin-access.spec.ts` (SC-004): every method and address registered under `/admin`, Medusa's and ours, read from the running server and asked for as Owner, Sales and Workshop; the expected answer written out in the test from contracts/access.md, never read from `access.ts`; a route on no list fails the test; a refused write changes nothing; a secret API key: 401; an account with no staff row: 401; `/admin/notifications` refused to Sales
- [x] T010 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-team.spec.ts`: contracts/admin-api.md "Team": the first person signed in becomes Owner while no staff row exists, and a second account made on the server does not; add, invite again (the old link stops), role changed and account switched off from the person's next request, switched on again; `last_owner`, also when two owners are switched off at once; `already_there`; an invitation accepted once and never after 7 days, refused with an email other than the invited one, `active` with its `user_id` after; Medusa's own invite and user routes answer `use_team_page`; each change writes a `team_change` line
- [x] T011 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-sign-in.spec.ts`: research R3 and FR-020: five wrong passwords in a row, the sixth try refused although right, for 15 minutes (the counter's clock moved on, not the test's); the same answers for an address with no account; six at once: one by one; a right password clears the count; a new password by the emailed link opens it at once; the link works once, not after 15 minutes, and ends older sessions; "Forgot password" answers the same for an unknown address and sends nothing
- [x] T012 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-menu.spec.ts`: `GET /admin/modules` lists `rbac`; `GET /rbac/me/permissions` answers contracts/access.md's names for each role, 401 signed out; every permission name found in the installed dashboard is on the Owner's list or on the left-out list (research R2)
- [x] T013 [P] [US3] Email tests `apps/backend/src/emails/__tests__/invitation.unit.spec.tsx` and `new-password.unit.spec.tsx` (contracts/emails.md), and `apps/backend/integration-tests/http/emails-team.spec.ts`: each sent once, its link opens the dashboard's page, no link in the log
- [x] T014 [P] [US3] Page and widget tests: `apps/backend/src/admin/routes/__tests__/team.unit.spec.tsx` (list, add, change, switch off with its question, invite again, each error in words) and `apps/backend/src/admin/widgets/__tests__/casamia-order.unit.spec.tsx` (extend: Sales sees "The owner does this" in place of refund, remove and cancel with money paid)
- [x] T015 [P] [US3] Playwright `apps/storefront/e2e/staff.spec.ts` (its own project): quickstart Phase 1 steps 1–8 in a browser, the invitation and the new password read from Mailpit; each role's menu, and every page's address typed by hand; axe on the Team page

### Implementation for User Story 3

- [x] T016 [US3] Add the module `apps/backend/src/modules/staff/` (model per data-model.md D36 `staff_member.id`, `staff_member.email`, `staff_member.role`, `staff_member.status`, `staff_member.user_id`; service; `index.ts`), register it and the user module's `valid_duration` of 7 days in `apps/backend/src/config/modules.ts`, and generate its migration
- [x] T017 [US3] Add `apps/backend/src/lib/access.ts` (contracts/access.md as one typed list: each role's routes, the routes closed for everyone, each role's menu names) and `apps/backend/src/lib/staff.ts` (who is asking: the role of a signed-in user, `invited` turned `active` on the first request, the first Owner)
- [x] T018 [US3] Add the checks `apps/backend/src/api/checks/staff.ts`, `invited-email.ts` and `sign-in-pause.ts` with `apps/backend/src/lib/sign-in-pause.ts`, and mount them in `apps/backend/src/api/middlewares.ts` (`/admin*`, `/admin/invites/accept`, `/auth/user/emailpass`), the staff check before 004's `useCasamiaPanel` (research R1, R3)
- [x] T019 [US3] Add the menu's answers: `rbac` added to `GET /admin/modules` in `apps/backend/src/api/middlewares.ts` and the route `apps/backend/src/api/rbac/me/permissions/route.ts`; `permissions` in `defineRouteConfig` of the seven pages in `apps/backend/src/admin/routes/` (research R2)
- [x] T020 [US3] Add the workflows `apps/backend/src/workflows/staff/index.ts` (add with its invitation, invite again, change role, switch off and on, under one lock with the last-owner rule, each writing its `team_change` line) and the routes `apps/backend/src/api/admin/team/route.ts`, `[id]/route.ts`, `[id]/invite/route.ts` with `validators.ts`
- [x] T021 [US3] Add the emails `apps/backend/src/emails/invitation.tsx` and `new-password.tsx`, sent by `apps/backend/src/subscribers/staff-invited.ts` and `password-reset.ts` through `apps/backend/src/lib/send-email.ts`; texts
- [x] T022 [US3] Give `can` its `refund`, `removePayment`, `cancelPaid` in `apps/backend/src/lib/casamia-panel.ts` and `apps/backend/src/api/admin/orders/[id]/casamia/route.ts`, and show "The owner does this" in `apps/backend/src/admin/lib/casamia-order.tsx` and `order-refunds.tsx`
- [x] T023 [US3] Implement per the pick the Team page `apps/backend/src/admin/routes/team/page.tsx`
- [x] T024 [US3] Add the `staff` Playwright project to `apps/storefront/playwright.config.ts` and its step to `.github/workflows/ci.yml`; add the 100% limits of `access.ts` and `checks/staff.ts` to `apps/backend/coverage-thresholds.mjs`; the owner's guide "The team"
- [x] T025 [US3] Run `specs/005-back-office/quickstart.md` Phase 1 by hand and note the result in the PR

**Checkpoint**: PR 1 complete. Each person has their own account, and no role can reach more than its
list by any way.

---

## Phase 4: User Story 1 - An order moves through the workshop (Priority: P1) · PR 2

**Goal**: the order's stage and timeline, the workshop's list, orders by stage, the customer's steps
and two emails, "arrive together", and what a cancelled order may keep (FR-001 to FR-007, FR-011 and
FR-012 in part, FR-017, FR-021, FR-034's record, FR-046 in part).

**Independent Test**: quickstart Phase 2: a made-to-order sofa through every stage, in both languages.

### Gates

- [x] T026 [US1] ⏸ Adel: samples of the Workshop list and one order (computer and phone), the panel's stage with its timeline and "move back", orders by stage and late ones above Medusa's list, the order page's steps, "arrive together" at checkout and on the order page, and the In production and Ready emails; in both languages where the customer sees it; then admin-or-code for each new text (away: chosen for them and written in `docs/decisions.md`, 26 Dec 2026, for their review)

### Tests for User Story 1 ⚠️ write first

- [x] T027 [P] [US1] Module test `apps/backend/src/modules/order-progress/__tests__/service.spec.ts`: data-model.md D37 `order_progress.id` (prefix `oprog`), `order_progress.stage` (four values, starts `placed`), `order_progress.production_started`, `order_progress.has_made_to_order`, `order_progress.due_day`, `order_progress.open`; one row per order through the link
- [x] T028 [P] [US1] Unit test `apps/backend/src/lib/__tests__/order-stages.unit.spec.ts`: every move of data-model.md "Moves" and "State changes" allowed or refused; `placed` → `ready` only with nothing made to order; the stages shown for a delivered, a cancelled and an older order with no row; the due day (the day placed in Egypt plus the longest lead time; none when all from stock); late or not on the day itself; Workshop's narrower list
- [x] T029 [P] [US1] Unit test `apps/backend/src/lib/__tests__/order-money.unit.spec.ts` (extend): contracts/money.md examples 32, 33 and 34: `keptAllowed` with production never started, started once and moved back, and nothing made to order
- [x] T030 [P] [US1] Integration test `apps/backend/integration-tests/http/store-place.spec.ts` and `store-place-online.spec.ts` (extend): placing writes data-model.md D39 `LineItem.metadata.made_to_order` and `LineItem.metadata.lead_time_weeks` on each line and the order's progress row in the same step; a later change of stock or of how the product is sold changes neither
- [x] T031 [P] [US1] Integration test `apps/backend/integration-tests/http/admin-stages.spec.ts`: `POST /admin/orders/:id/stage` per contracts/admin-api.md: each move, its `team_change` line with who and whether the customer was told, `moved_meanwhile` for two at once, `not_a_move`, `cancel_request_waiting`, `payment_waiting` with the amount for Sales and without it for Workshop, `confirmUnpaid`; delivering and cancelling from any stage closes the row; an order placed before the feature moves on
- [x] T032 [P] [US1] Integration test `apps/backend/integration-tests/http/admin-workshop.spec.ts`: `GET /admin/workshop` and `/admin/workshop/:orderId`: which orders, their order and what each holds; the answers as each role searched for the customer's name, mobile, address, email and every price (FR-017); `GET /admin/order-stages` by stage and late, with its pages (FR-006)
- [x] T033 [P] [US1] Integration test `apps/backend/integration-tests/http/admin-cancel-paid.spec.ts` and `admin-cancel-requests.spec.ts` (extend): nothing kept before production, up to 30% after, also once moved back; 004's cases that keep money start production first, their amounts unchanged
- [x] T034 [P] [US1] Integration test `apps/backend/integration-tests/http/store-order-page.spec.ts` (extend): `steps` per contracts/store-api.md for each stage, quality check shown as in production, `together`; the team's facts never in the answer; `store-bag-check.spec.ts` (extend): `BagView.together`
- [x] T035 [P] [US1] Email tests `apps/backend/src/emails/__tests__/order-in-production.unit.spec.tsx` and `order-ready.unit.spec.tsx`, both languages, and `apps/backend/integration-tests/http/emails-stages.spec.ts`: one of each per order whatever the moves back and forward (FR-012)
- [x] T036 [P] [US1] Page and panel tests: `apps/backend/src/admin/routes/__tests__/workshop.unit.spec.tsx`, `apps/backend/src/admin/widgets/__tests__/order-stages.unit.spec.tsx`, `apps/backend/src/admin/widgets/__tests__/casamia-order.unit.spec.tsx` (extend: the stage, its next step in two presses, move back, the unpaid question, moved meanwhile, the timeline), `apps/backend/src/admin/widgets/__tests__/workshop-first.unit.spec.tsx` (Workshop goes from its profile to its list)
- [x] T037 [P] [US1] Storefront tests: `apps/storefront/src/components/order/OrderSteps.test.tsx` (new), `OrderView.test.tsx` (extend), `apps/storefront/src/components/checkout/OrderSummary.test.tsx` (new or extend: "arrive together, in about N weeks"), both languages
- [x] T038 [P] [US1] Playwright `apps/storefront/e2e/stages.spec.ts` (its own project): quickstart Phase 2 steps 1–6 as Workshop, Sales and the customer in English and Arabic; the workshop's list and a move at 390 px; axe on the order page's steps and the Workshop page

### Implementation for User Story 1

- [x] T039 [US1] Add the module `apps/backend/src/modules/order-progress/` (model per data-model.md D37 `order_progress.id`, `order_progress.stage`, `order_progress.production_started`, `order_progress.has_made_to_order`, `order_progress.due_day`, `order_progress.open`; service; `index.ts`), register it, add the link `apps/backend/src/links/order-progress-order.ts` and generate the migrations
- [x] T040 [US1] Add `apps/backend/src/lib/order-stages.ts` (moves, stages shown, due day, late)
- [x] T041 [US1] Write data-model.md D39 `LineItem.metadata.made_to_order`, `LineItem.metadata.lead_time_weeks` and the progress row in `apps/backend/src/workflows/place-order/index.ts`; read them in `apps/backend/src/lib/order-view.ts` (the old way for lines without them)
- [x] T042 [US1] Add the workflow `apps/backend/src/workflows/move-order/index.ts` under the order's lock with its `team_change` line and events, and the subscribers that close the row on `delivery.created` and `order.canceled` in `apps/backend/src/subscribers/`
- [x] T043 [US1] Add the routes `apps/backend/src/api/admin/orders/[id]/stage/route.ts`, `apps/backend/src/api/admin/workshop/route.ts`, `apps/backend/src/api/admin/workshop/[orderId]/route.ts`, `apps/backend/src/api/admin/order-stages/route.ts` with validators, and `progress` in `apps/backend/src/lib/casamia-panel.ts`
- [x] T044 [US1] Let `keptAllowed` in `apps/backend/src/lib/order-money.ts` take whether production started and whether anything was made to order, read in `apps/backend/src/lib/cancel-order.ts` and `casamia-panel.ts` (research R10)
- [x] T045 [US1] Add `steps` and `together` to `apps/backend/src/lib/order-view.ts` and `together` to `apps/backend/src/lib/bag-view.ts` (contracts/store-api.md)
- [x] T046 [US1] Add the emails `apps/backend/src/emails/order-in-production.tsx` and `order-ready.tsx` and their subscriber `apps/backend/src/subscribers/order-moved.ts`; texts
- [x] T047 [US1] Implement per the pick `apps/backend/src/admin/routes/workshop/page.tsx` and `workshop/[id]/page.tsx`, the stage part in `apps/backend/src/admin/lib/order-stage.tsx` on the panel, `apps/backend/src/admin/widgets/order-stages.tsx` (`order.list.before`) and `workshop-first.tsx` (`profile.details.before`)
- [x] T048 [US1] Implement per the pick `apps/storefront/src/components/order/OrderSteps.tsx` in `OrderView.tsx`, "arrive together" there and in `apps/storefront/src/components/checkout/OrderSummary.tsx`; the schemas in `apps/storefront/src/lib/checkout/` and `apps/storefront/src/lib/order/`; texts
- [x] T049 [US1] Add the `stages` Playwright project and its CI step; the 100% limit of `order-stages.ts`; the owner's guide "Stages and the workshop's list"
- [x] T050 [US1] Run quickstart Phase 2 by hand and note the result in the PR

**Checkpoint**: PR 2 complete. Anyone can tell where an order stands, and the customer sees it too.

---

## Phase 5: User Story 2 - The team plans the deliveries (Priority: P1) · PR 3

**Goal**: the delivery day, hours, who delivers and the note; the Deliveries page and the printed
day; the customer's page and email (FR-008 to FR-012, FR-046).

**Independent Test**: quickstart Phase 3: set, change and remove a day; the page, the sheet, the
customer's page and the emails.

### Gates

- [x] T051 [US2] ⏸ Adel: samples of the panel's delivery part, the Deliveries page (computer and phone), the printed day, the order page's delivery with a courier, and the Delivery day email; then admin-or-code for each new text (away: chosen for them and written in `docs/decisions.md`, 26 Dec 2026, for their review)

### Tests for User Story 2 ⚠️ write first

- [x] T052 [P] [US2] Unit test `apps/backend/src/lib/__tests__/delivery-plan.unit.spec.ts` and module test `apps/backend/src/modules/order-progress/__tests__/service.spec.ts` (extend): data-model.md D37 `order_progress.delivery_day`, `order_progress.delivery_from`, `order_progress.delivery_to`, `order_progress.carrier`, `order_progress.delivery_note`, `order_progress.courier_name`, `order_progress.courier_link` with each rule of "Validation rules"; whether a change is one to tell the customer
- [x] T053 [P] [US2] Integration test `apps/backend/integration-tests/http/admin-delivery-day.spec.ts`: `POST /admin/orders/:id/delivery` per contracts/admin-api.md: set, change, remove; `past_day`, `invalid`, `closed_order`; its `team_change` lines; refused to Workshop
- [x] T054 [P] [US2] Integration test `apps/backend/integration-tests/http/admin-deliveries.spec.ts`: `GET /admin/deliveries`: ready with no day, days passed, coming days in order, each stop's fields and `toCollect` from `order-money.ts`; a delivered or cancelled order gone at once
- [x] T055 [P] [US2] Integration test `apps/backend/integration-tests/http/store-order-page.spec.ts` (extend): `delivery` with the courier, never the note; `apps/backend/src/emails/__tests__/delivery-day.unit.spec.tsx` and `apps/backend/integration-tests/http/emails-delivery-day.spec.ts`: one for a new day, one for changed hours, none for the note or a removal; "Ready" with a day already set sends one email that says both
- [x] T056 [P] [US2] Page and panel tests: `apps/backend/src/admin/routes/__tests__/deliveries.unit.spec.tsx` (the three parts, one day's sheet and its print) and `apps/backend/src/admin/widgets/__tests__/casamia-order.unit.spec.tsx` (extend: the delivery part); `apps/storefront/src/components/order/OrderSteps.test.tsx` (extend: the day, hours and courier)
- [x] T057 [P] [US2] Playwright `apps/storefront/e2e/deliveries.spec.ts` (its own project): quickstart Phase 3 in English and Arabic; the Deliveries page at 390 px; the sheet as the printer gets it; axe

### Implementation for User Story 2

- [x] T058 [US2] Add data-model.md D37 `order_progress.delivery_day`, `order_progress.delivery_from`, `order_progress.delivery_to`, `order_progress.carrier`, `order_progress.delivery_note`, `order_progress.courier_name`, `order_progress.courier_link` to `apps/backend/src/modules/order-progress/models/order-progress.ts`, generate the migration, and add `apps/backend/src/lib/delivery-plan.ts`
- [x] T059 [US2] Add the workflow `apps/backend/src/workflows/plan-delivery/index.ts` and the routes `apps/backend/src/api/admin/orders/[id]/delivery/route.ts` and `apps/backend/src/api/admin/deliveries/route.ts` with validators; `delivery` in `apps/backend/src/lib/casamia-panel.ts` and `order-view.ts`
- [x] T060 [US2] Add the email `apps/backend/src/emails/delivery-day.tsx`, its subscriber `apps/backend/src/subscribers/delivery-planned.ts`, and the day in `order-ready.tsx`; texts
- [x] T061 [US2] Implement per the pick `apps/backend/src/admin/lib/order-delivery.tsx` on the panel and `apps/backend/src/admin/routes/deliveries/page.tsx` with its printed day; the order page's delivery in `apps/storefront/src/components/order/OrderSteps.tsx`; texts
- [x] T062 [US2] Add the `deliveries` Playwright project and its CI step; the owner's guide "Deliveries"
- [x] T063 [US2] Run quickstart Phase 3 by hand and note the result in the PR

**Checkpoint**: PR 3 complete. A day is agreed once, remembered, printed and known to the customer.

---

## Phase 6: User Story 4 - A consultation booked on the site reaches the team (Priority: P1) · PR 4

**Goal**: the drawer keeps the booking, offers only open times, and says when it didn't go through;
the Consultations page with its list and calendar; how many at once; the emails and WhatsApp (FR-022
to FR-027).

**Independent Test**: quickstart Phase 4: book in each language and place, confirm, move, cancel; the
times the drawer offers; twice at once.

### Gates

- [x] T064 [US4] ⏸ Adel (away: chosen for them and written in `docs/decisions.md`, 26 Dec 2026, for their review): samples of the Consultations page (list, week, month, one booking, by hand, phone), the drawer waiting for its times, a full time and a full day, "just taken", "didn't go through" with WhatsApp, the setting, and the five emails; then admin-or-code for each new text

### Tests for User Story 4 ⚠️ write first

- [x] T065 [P] [US4] Module test `apps/backend/src/modules/consultation/__tests__/service.spec.ts`: data-model.md D40 `consultation.id` (prefix `cons`), `consultation.place`, `consultation.plan`, `consultation.day`, `consultation.time`, `consultation.name`, `consultation.mobile`, `consultation.email`, `consultation.note`, `consultation.locale`, `consultation.source`, `consultation.status`, `consultation.where`, `consultation.team_note`, each with its values and lengths
- [x] T066 [P] [US4] Unit test `apps/backend/src/lib/__tests__/consultation-times.unit.spec.ts`: the 14 days from tomorrow in Egypt and the five times (the storefront's present cases moved here), full by number confirmed, a day full, late after 24 hours, the number lowered below what is confirmed
- [x] T067 [P] [US4] Integration test `apps/backend/integration-tests/http/store-consultations.spec.ts`: contracts/store-api.md "Consultations": the times without any count, a booking kept with everything and answered 201, `full` with fresh days, `not_offered`, `invalid`, 10 an hour from one address; nothing kept when refused
- [x] T068 [P] [US4] Integration test `apps/backend/integration-tests/http/admin-consultations.spec.ts`: contracts/admin-api.md "Consultations": list with waiting first and late ones, by hand, changed, confirmed (changed first), moved, cancelled, done; `full`, `past_day`, `not_waiting`, `not_confirmed`; two confirmed at once for one place: one (SC-005); the WhatsApp message in the visitor's language; each step's `team_change` line; `admin-casamia-settings.spec.ts` (extend): data-model.md D40 `Store.metadata.consultations_at_once`, the Owner's only
- [x] T069 [P] [US4] Email tests `apps/backend/src/emails/__tests__/consultation.unit.spec.tsx` and `new-consultation.unit.spec.tsx`, and `apps/backend/integration-tests/http/emails-consultations.spec.ts`: the team's for each booking, the visitor's only with an email, in their language, one for each step
- [x] T070 [P] [US4] Page tests: `apps/backend/src/admin/routes/__tests__/consultations.unit.spec.tsx` (list, week, month, one booking, by hand) and `apps/backend/src/admin/widgets/__tests__/casamia-settings.unit.spec.tsx` (extend)
- [x] T071 [P] [US4] Storefront tests: `apps/storefront/src/app/api/booking/route.test.ts` and `apps/storefront/src/app/api/booking/times/route.test.ts` (new), `apps/storefront/src/components/booking/BookingDrawer.test.tsx` and `BookingDrawer.offline.test.tsx` (extend: times loading, full, taken meanwhile with everything kept, not sent, sent twice), `apps/storefront/src/lib/dates.test.ts` (the days' cases move to the backend)
- [x] T072 [P] [US4] Playwright `apps/storefront/e2e/consultations.spec.ts` (its own project): quickstart Phase 4 steps 1–5 in English and Arabic; the drawer and the Consultations page with axe at 390, 768, 1440 and 2560 px

### Implementation for User Story 4

- [x] T073 [US4] Add the module `apps/backend/src/modules/consultation/` (model per data-model.md D40 `consultation.id`, `consultation.place`, `consultation.plan`, `consultation.day`, `consultation.time`, `consultation.name`, `consultation.mobile`, `consultation.email`, `consultation.note`, `consultation.locale`, `consultation.source`, `consultation.status`, `consultation.where`, `consultation.team_note`; service; `index.ts`), register it and generate its migration
- [x] T074 [US4] Add `apps/backend/src/lib/consultation-times.ts` (days, times, places left) and data-model.md D40 `Store.metadata.consultations_at_once` to `apps/backend/src/api/admin/casamia-settings/route.ts` and `validators.ts`
- [x] T075 [US4] Add the workflows `apps/backend/src/workflows/consultation/index.ts` (book, change, confirm, move, cancel, done, under the lock of the day and time, with their `team_change` lines and events)
- [x] T076 [US4] Add the routes `apps/backend/src/api/store/consultations/route.ts`, `times/route.ts`, `apps/backend/src/api/admin/consultations/route.ts`, `[id]/route.ts`, `[id]/confirm/route.ts`, `[id]/cancel/route.ts`, `[id]/done/route.ts` with validators, and the limit in `apps/backend/src/lib/limits.ts`
- [x] T077 [US4] Add the emails `apps/backend/src/emails/new-consultation.tsx` and `consultation.tsx` (received, confirmed, moved, cancelled) and the subscriber `apps/backend/src/subscribers/consultation.ts`; texts, and the WhatsApp message in both languages
- [x] T078 [US4] Implement per the pick `apps/backend/src/admin/routes/consultations/page.tsx` and the setting in `apps/backend/src/admin/widgets/casamia-settings.tsx`
- [x] T079 [US4] Implement per the pick the drawer in `apps/storefront/src/components/booking/BookingDrawer.tsx` and `DayPicker.tsx`, the handlers `apps/storefront/src/app/api/booking/route.ts` and `times/route.ts`; take the days and times out of `apps/storefront/src/lib/dates.ts`; texts
- [x] T080 [US4] Add the `consultations` Playwright project and its CI step; the owner's guide "Consultations"
- [x] T081 [US4] Run quickstart Phase 4 by hand and note the result in the PR

**Checkpoint**: PR 4 complete. No visitor sees a thank-you for a booking the team never got.

---

## Phase 7: User Story 5 - The owner edits the homepage (Priority: P2) · PR 5

**Goal**: the content page, the site reading it within 5 minutes, the last content kept when the back
office is down, nothing changed on the first day (FR-028 to FR-032).

**Independent Test**: quickstart Phase 5: change every item one at a time, empty each optional one.

### Gates

- [x] T082 [US5] ⏸ Adel (away: chosen for them and written in `docs/decisions.md`, 26 Dec 2026, for their review): samples of the Homepage content page (its parts, one part open, a photo with its point of focus, what is missing, changed meanwhile); then admin-or-code for each new text

### Tests for User Story 5 ⚠️ write first

- [x] T083 [P] [US5] Tests of `packages/site-content/src/*.test.ts`: the storefront's `schema.ts` and `home.ts` cases moved here; data-model.md D41 `site_content.part` (the twelve parts) each with its own schema, together exactly `SiteContent` and `HomeContent` without the reviews; an uploaded photo's address accepted; each missing text named in words
- [x] T084 [P] [US5] Module test `apps/backend/src/modules/site-content/__tests__/service.spec.ts`: data-model.md D41 `site_content.id` (prefix `cont`), `site_content.part` (unique), `site_content.value`, `site_content.version`
- [x] T085 [P] [US5] Integration test `apps/backend/integration-tests/http/admin-site-content.spec.ts`: contracts/admin-api.md "Homepage content": the starting words with `version` 0; one part saved and its `team_change` line; `changed_meanwhile` for two at once; `invalid` naming each missing thing; a new or changed link opened on the site (a small server standing for it), an unchanged one never asked for, `no_such_page`; photos: `not_a_photo`, `too_heavy`, `too_small`; the Owner's only
- [x] T086 [P] [US5] Integration test `apps/backend/integration-tests/http/store-site-content.spec.ts`: `GET /store/site-content` holds the same words as `packages/site-content` before anything is saved, then the saved part; no versions or people
- [x] T087 [P] [US5] Page test `apps/backend/src/admin/routes/__tests__/homepage-content.unit.spec.tsx`: each part's form, slides and links added, removed and moved, one slide always left, Arabic fields right to left, what is missing named beside its field, changed meanwhile
- [x] T088 [P] [US5] Storefront tests: `apps/storefront/src/content/source.test.ts` (extend: read from the backend, kept 5 minutes, the last good copy when it is down, the starting words without the sale after a restart, a wrong answer never shown), `apps/storefront/src/next-config.test.ts` or its present test (the shop's photo address allowed)
- [x] T089 [P] [US5] Playwright `apps/storefront/e2e/homepage-content.spec.ts` (its own project): quickstart Phase 5 steps 2–5; the homepage's screenshots unchanged before anything is saved, in both languages at phone and desktop widths (SC-007); axe on the content page

### Implementation for User Story 5

- [x] T090 [US5] Add `packages/site-content/` (`package.json` named `@casamia/site-content` built like `@casamia/phone`, `src/schema.ts`, `src/parts.ts`, `src/start.ts` from `apps/storefront/src/content/schema.ts` and `home.ts`); add it to both `package.json`s and both `Dockerfile`s; `apps/storefront/src/content/` keeps `source.ts` and what draws the page
- [x] T091 [US5] Add the module `apps/backend/src/modules/site-content/` (model per data-model.md D41 `site_content.id`, `site_content.part`, `site_content.value`, `site_content.version`; service; `index.ts`), register it and generate its migration
- [x] T092 [US5] Add the workflow `apps/backend/src/workflows/site-content/index.ts` (save a part by its version, with its `team_change` line), `apps/backend/src/lib/site-links.ts` (does a new link open?) and the routes `apps/backend/src/api/admin/site-content/route.ts`, `[part]/route.ts`, `photos/route.ts`, `apps/backend/src/api/store/site-content/route.ts` with validators
- [x] T093 [US5] Read the content in `apps/storefront/src/content/source.ts` with `createSavedCopy` (`apps/storefront/src/lib/catalog/saved-copy.ts`) (research R8)
- [x] T094 [US5] Implement per the pick `apps/backend/src/admin/routes/homepage-content/page.tsx` with its parts' forms in `apps/backend/src/admin/lib/site-content/`
- [x] T095 [US5] Add the `homepage-content` Playwright project and its CI step; the owner's guide "The homepage"; mark the items of `docs/content-model.md` as edited there
- [x] T096 [US5] Run quickstart Phase 5 by hand, timed for SC-006, and note the result in the PR

**Checkpoint**: PR 5 complete. The owner changes the homepage without a developer.

---

## Phase 8: User Story 6 - A customer asks to return a piece (Priority: P2) · PR 6

**Goal**: asking on the order page, the team's answer, pieces received and back in stock, the refund
settled by the Owner, what product pages and checkout say, the emails (FR-033 to FR-041).

**Independent Test**: quickstart Phase 6: contracts/money.md examples 21 to 31 on orders paid each way.

### Gates

- [X] T097 [US6] ⏸ Adel (chosen while they were away, `docs/decisions.md`): samples of "Ask to return" (pieces, reasons, collected or showroom, what comes back), the request's steps on the order page, the notes on product pages and at checkout, the Returns page and the panel's return part (accept, decline, received, refund), and the emails; then admin-or-code for each new text

### Tests for User Story 6 ⚠️ write first

- [X] T098 [P] [US6] Module tests `apps/backend/src/modules/return-request/__tests__/service.spec.ts`: data-model.md D42 `return_request.id` (prefix `rret`), `return_request.status`, `return_request.items`, `return_request.explanation`, `return_request.back_by`, `return_request.trip_fee`, `return_request.offered`, `return_request.asked_by`, `return_request.answer`, `return_request.received_at`, `return_request.amount`; `apps/backend/src/modules/order-refund/__tests__/service.spec.ts` (extend): D43 `order_refund.reason` `returned` and `order_refund.return_id`
- [X] T099 [P] [US6] Unit tests `apps/backend/src/lib/__tests__/return-rules.unit.spec.ts` (what can be returned, why and until when, to the day in Egypt; quantities already asked for; examples 21 to 26 "Offered") and `order-money.unit.spec.ts` (extend: examples 21 to 31, each also checking 004's rule 9)
- [X] T100 [P] [US6] Integration test `apps/backend/integration-tests/http/store-returns.spec.ts`: contracts/store-api.md returns and quote, by the link and by the account: `returns.offer`, asked twice, two at once, `not_returnable`, `refund_changed`, a stranger's order 404, the fee of the day of the request
- [X] T101 [P] [US6] Integration test `apps/backend/integration-tests/http/admin-returns.spec.ts`: contracts/admin-api.md "Returns": by hand, accept, decline, receive with stock raised only for pieces from stock marked to sell again, settle by the Owner only: examples 21 to 31 through the stand-in and by bank transfer; `too_much`, `money_changed`, `not_received`; two settled at once: one; a refund Paymob refuses stays owed back; Medusa's own return routes closed; `team_change` lines
- [X] T102 [P] [US6] Email tests `apps/backend/src/emails/__tests__/return-request.unit.spec.tsx`, `new-return.unit.spec.tsx`, `refund.unit.spec.tsx` (extend) and `apps/backend/integration-tests/http/emails-returns.spec.ts`
- [X] T103 [P] [US6] Page and panel tests: `apps/backend/src/admin/routes/__tests__/returns.unit.spec.tsx`, `apps/backend/src/admin/widgets/__tests__/casamia-order.unit.spec.tsx` (extend: each step, "The owner does this" for Sales, the day the refund is due)
- [X] T104 [P] [US6] Storefront tests: `apps/storefront/src/components/order/ReturnForm.test.tsx` and `OrderReturns.test.tsx` (new), the pages and handlers of contracts/routes.md, `apps/storefront/src/components/product/` and `apps/storefront/src/components/checkout/` (extend: what can be returned), both languages
- [X] T105 [P] [US6] Playwright `apps/storefront/e2e/returns.spec.ts` (its own project): quickstart Phase 6 in English and Arabic through the panel and the order page; axe at 375, 768, 1440 and 2560 px

### Implementation for User Story 6

- [X] T106 [US6] Add the module `apps/backend/src/modules/return-request/` (model per data-model.md D42 `return_request.id`, `return_request.status`, `return_request.items`, `return_request.explanation`, `return_request.back_by`, `return_request.trip_fee`, `return_request.offered`, `return_request.asked_by`, `return_request.answer`, `return_request.received_at`, `return_request.amount`; service; `index.ts`), the link `apps/backend/src/links/return-request-order.ts`, and D43 `order_refund.reason` and `order_refund.return_id` in `apps/backend/src/modules/order-refund/models/order-refund.ts`; register and generate the migrations
- [X] T107 [US6] Add `apps/backend/src/lib/return-rules.ts` and the settled returns to the costs in `apps/backend/src/lib/order-money.ts` and `order-payments.ts` (contracts/money.md)
- [X] T108 [US6] Add the workflows `apps/backend/src/workflows/return-request/index.ts` (ask, accept, decline, receive with the stock, settle with 004's refunds), under the order's lock
- [X] T109 [US6] Add the routes `apps/backend/src/api/store/order-pages/[id]/[key]/returns/` and `apps/backend/src/api/store/customers/me/orders/[id]/returns/` (each with `quote/`), `apps/backend/src/api/admin/returns/` and `apps/backend/src/api/admin/orders/[id]/returns/`; `returns` in `apps/backend/src/lib/order-view.ts` and `casamia-panel.ts`; `returnable` in `bag-view.ts`
- [X] T110 [US6] Add the emails `apps/backend/src/emails/return-request.tsx` (accepted, declined), `new-return.tsx` (asked for, to refund), the reason in `refund.tsx`, and the subscriber `apps/backend/src/subscribers/return-request.ts`; texts
- [X] T111 [US6] Implement per the pick `apps/backend/src/admin/routes/returns/page.tsx` and `apps/backend/src/admin/lib/order-returns.tsx` on the panel
- [X] T112 [US6] Implement per the pick `apps/storefront/src/components/order/ReturnForm.tsx` and `OrderReturns.tsx`, the pages `apps/storefront/src/app/[locale]/orders/[id]/[key]/return/page.tsx` and `apps/storefront/src/app/[locale]/account/orders/[id]/return/page.tsx`, their handlers, and the notes on product pages and at checkout; texts
- [X] T113 [US6] Add the `returns` Playwright project and its CI step; the 100% limits of `return-rules.ts` and `workflows/return-request/`; the owner's guide "Returns"
- [X] T114 [US6] Run quickstart Phase 6 by hand and note the result in the PR

**Checkpoint**: PR 6 complete. A return is asked for, answered, received and refunded, and the order's
money still adds up.

---

## Phase 9: User Story 7 - The owner sees how the shop is doing (Priority: P3) · PR 7

**Goal**: the figures of a period, the money still to pay, the download (FR-042 to FR-044).

**Independent Test**: quickstart Phase 7: a known set of orders, every figure by hand.

### Gates

- [x] T115 [US7] ⏸ Adel: samples of the Reports page (this month, last month, a period, an empty one; phone); then admin-or-code for each new text (away: chosen for them and written in `docs/decisions.md`, 26 Dec 2026, for their review)

### Tests for User Story 7 ⚠️ write first

- [x] T116 [P] [US7] Unit test `apps/backend/src/lib/__tests__/reports.unit.spec.ts`: contracts/money.md "Reports", each line: days at Egypt's midnight and across the change of clocks, a payment on another day than its order, removed payments, refunds sent, cancelled orders and settled returns out of the best sellers, ten at most, still to pay
- [x] T117 [P] [US7] Integration test `apps/backend/integration-tests/http/admin-reports.spec.ts`: a known set of orders paid each way: every figure to the pound (SC-009); the file's figures the same, readable Arabic, a name starting with `=` not run by the spreadsheet; the Owner's only; `apps/backend/integration-tests/http/admin-reports-speed.spec.ts`: a month of 1,000 orders under 3 seconds
- [x] T118 [P] [US7] Page test `apps/backend/src/admin/routes/__tests__/reports.unit.spec.tsx`, and Playwright `apps/storefront/e2e/reports.spec.ts` (its own project): quickstart Phase 7 steps 1 and 2; axe

### Implementation for User Story 7

- [x] T119 [US7] Add `apps/backend/src/lib/reports.ts` and the routes `apps/backend/src/api/admin/reports/route.ts` and `export/route.ts` with validators (research R11)
- [x] T120 [US7] Implement per the pick `apps/backend/src/admin/routes/reports/page.tsx`
- [x] T121 [US7] Add the `reports` Playwright project and its CI step; the 100% limit of `reports.ts`; the owner's guide "Reports"
- [x] T122 [US7] Run quickstart Phase 7 by hand and note the result in the PR

**Checkpoint**: PR 7 complete. The month's figures are one page and one file.

---

## Phase 10: Polish & cross-cutting concerns · PR 8

- [x] T123 [P] Playwright `apps/storefront/e2e/keyboard-purchase.spec.ts` (extend): the booking drawer and "Ask to return" by keyboard alone in both languages, a visible focus mark at every step
- [x] T124 [P] Playwright `apps/storefront/e2e/responsive.spec.ts` (extend): every new customer page and state at 375, 768, 1440 and 2560 px in both languages, nothing sideways; the workshop's list, a move and the Deliveries page at 390 px (FR-046)
- [x] T125 [P] Speed checks in `apps/storefront/e2e/lcp.spec.ts` (extend): the homepage as fast as before with content from the back office; SC-001's two presses, SC-003's emails within 2 minutes, SC-010's day set in under 1 minute, each where its own spec already opens the page
- [x] T126 [P] Deploy test `deploy/tests/upgrade.test.ts` (new): the six new tables after a deploy on an existing database, its present account becoming Owner, a booking kept, the homepage unchanged
- [x] T127 Write `specs/005-back-office/checklists/success-criteria.md`: SC-001 to SC-010, each with its test and evidence
- [x] T128 Update `docs/tech-spec.md` (the back office as built), the owner's guide `apps/backend/src/admin/README.md` and `deploy/README.md` (the first account, adding people)
- [x] T129 Set up a fresh clone from the guides and run quickstart Phases 1–7; fix any step that doesn't work as written
- [x] T132 Orders changed or made with Medusa's own pages (found by the review of phase 7): `/admin/order-edits*` refuses, in plain words, more than 99 of a piece on a line, half a pound and a code worth more than its pieces, and any edit once the order is delivered; a payment asked for ends when an edit leaves less to pay; an order's email and address are kept only as checkout keeps them, the governorate by its name in either language; Medusa's draft orders are closed and out of the menu, as an order for a customer who called is placed on the site; the panel and the emails of an order without a language are in English. Tests in `apps/backend/integration-tests/http/admin-orders-by-hand.spec.ts`
- [ ] T130 ⏸ Adel's word: update staging (backup first, migrations), an account for each role, and quickstart Phases 1–7 there
- [ ] T131 ⏸ Adel: their review on their phone and 2560 px screen in both languages (SC-002), with the picks made while they were away; changes they ask for go in this PR

---

## Dependencies & execution order

### Phase dependencies

- Setup and Foundational (PR 1) come first: the log every change writes to.
- US3 (PR 1) before every other story: the roles, the access list and its test.
- US1 (PR 2) before US2 (PR 3), which adds the delivery to the same record, and before US6 (PR 6),
  which reads what each piece was sold as.
- US4 (PR 4) and US5 (PR 5) need only PR 1.
- US7 (PR 7) after US6: best sellers leave out returned pieces.
- PRs merge one at a time; which ones can be built side by side is below. Polish closes PR 8.

### Inside each story

Gate (⏸) → tests (failing) → models and migrations → lib and workflows → routes → back office pages →
emails → storefront → quickstart by hand.

### Parallel opportunities

Tasks marked [P] in one story touch different files: a story's tests can be written together, and the
storefront's part beside the back office's once the contracts are fixed.

### Working on phases side by side (Adel, 26 Dec 2026)

PR 1 is built alone: every later page depends on it. Once it is merged, three tracks run at the same
time, each in its own git worktree with its own database, backend and storefront ports:

| Track | PRs, in order                                   | Why it can stand alone                          |
| ----- | ----------------------------------------------- | ----------------------------------------------- |
| A     | 2 stages → 3 deliveries → 6 returns → 7 reports | Each builds on the one before                   |
| B     | 4 consultations                                 | Its own table, page and drawer; no order in it  |
| C     | 5 homepage content                              | Its own table, page and package; no order in it |

- PRs still merge one at a time: the next one takes `main` in first, and its checks run again.
- Files every track adds to (`access.ts`, `middlewares.ts`, `config/modules.ts`, `send-email.ts`, the
  two message files, `playwright.config.ts`, `ci.yml`, `docs/content-model.md`, `docs/decisions.md`): only
  added to, each track in its own block, and never reordered.
- PR 8 starts when all three tracks are merged.

## Parallel examples

```text
User Story 3: after the gate T006, the tests together: T007 … T015
  then T016 → … → T025, back office page ∥ emails ∥ storefront once the routes answer
User Story 1: after the gate T026, the tests together: T027 … T038
  then T039 → … → T050, back office page ∥ emails ∥ storefront once the routes answer
User Story 2: after the gate T051, the tests together: T052 … T057
  then T058 → … → T063, back office page ∥ emails ∥ storefront once the routes answer
User Story 4: after the gate T064, the tests together: T065 … T072
  then T073 → … → T081, back office page ∥ emails ∥ storefront once the routes answer
User Story 5: after the gate T082, the tests together: T083 … T089
  then T090 → … → T096, back office page ∥ emails ∥ storefront once the routes answer
User Story 6: after the gate T097, the tests together: T098 … T105
  then T106 → … → T114, back office page ∥ emails ∥ storefront once the routes answer
User Story 7: after the gate T115, the tests together: T116 … T118
  then T119 → … → T122, back office page ∥ emails ∥ storefront once the routes answer
```

## Implementation strategy

### MVP first

PR 1 (US3) is useful on its own: the team can sign in and work with today's back office, each seeing
only their part. PR 2 to 4 complete the daily work (all P1). Nothing launches before feature 006.

### Incremental delivery

1. PR 1: staff accounts → Sales can take over orders and payments.
2. PR 2: stages → the workshop works from its own list, the customer follows the order.
3. PR 3: deliveries → days agreed, printed and emailed.
4. PR 4: consultations → the drawer's promise is kept.
5. PR 5: homepage content → the owner changes words and photos.
6. PR 6: returns → the law's 14 days, recorded.
7. PR 7: reports → the month at a glance.
8. PR 8: polish, staging, Adel's review.

## Notes

- [P] tasks = different files, no dependencies on unfinished tasks.
- Every test must fail before its code exists; run the whole suite before each PR.
- Every new data field cites `data-model.md` (D36–D43); a change found while building is recorded in
  `docs/decisions.md` and in `data-model.md` for Adel's review.
