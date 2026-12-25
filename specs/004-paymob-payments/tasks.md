---
description: "Task list for feature 004 – Payments with Paymob"
---

# Tasks: Payments with Paymob

**Input**: Design documents from `specs/004-paymob-payments/` (plan.md, spec.md, research.md,
data-model.md, contracts/, quickstart.md)

**Prerequisites**: plan.md, spec.md, research.md, data-model.md (D29–D35 approved by Adel on
24 Dec 2026), contracts/

**Tests**: REQUIRED. The constitution (V) and CLAUDE.md ask for unit, integration, Playwright and
accessibility tests in the same PR, written with or before the code. In each story the test tasks
come first and must fail before the code they cover exists. Coverage ≥ 99% per workspace, 100% on
money code: `apps/backend/src/lib/order-money.ts`, `apps/backend/src/modules/paymob/` (the client,
the HMAC check and the provider), `apps/backend/src/api/hooks/paymob/route.ts`,
`apps/backend/src/workflows/confirm-paymob/`, plus 002's and 003's money code as it is. Every
example in `contracts/money.md` is a test. Paymob is the stand-in (`tools/paymob-stand-in`) in
every automated test, never a mock inside the apps; emails are read from Mailpit. No skipped,
weakened or mocked-away tests, no coverage exclusions, no test-only code in the apps. When a test
cannot pass honestly, stop and ask Adel.

**Organization**: tasks are grouped by user story, in the order of the 5 pull requests of plan.md
"Phases": US1 (paying online) first, then US3 (payments the team records) before US2 (asking for
a payment), because a request paid at the showroom is a recorded payment. US5 (what the customer
sees) has no PR of its own: each PR adds its part of the order page, labelled [US5].

## How the task sections map to delivery phases (one PR each)

`/speckit-implement Phase N only` means delivery phase N of plan.md. Do exactly these sections,
then stop, commit, push and open the PR:

| Delivery phase (PR)                   | Task sections                                    | Task IDs  |
| ------------------------------------- | ------------------------------------------------ | --------- |
| 1. Paying online at checkout          | Phase 1 Setup, Phase 2 Foundational, Phase 3 US1 | T001–T040 |
| 2. Payments the team records          | Phase 4 US3                                      | T041–T060 |
| 3. Asking for a payment               | Phase 5 US2                                      | T061–T086 |
| 4. Refunds and cancelling paid orders | Phase 6 US4                                      | T087–T109 |
| 5. Polish and staging                 | Phase 7 Polish                                   | T110–T119 |

The spec, plan and design documents of `specs/004-paymob-payments/` go in with PR 1, with the
`docs/decisions.md` lines recorded during `/speckit-specify`, `/speckit-clarify` and
`/speckit-plan`.

Every PR also:

- shows Adel the samples before building any page, admin panel or email it adds (⏸);
- asks admin-or-code for every new text and records it in `docs/content-model.md`;
- lists any improvement over the approved design for Adel;
- generates the migration of any new module or link with `medusa db:generate` (run with the SMTP
  settings, 003's quickstart);
- passes CI with no skipped tests;
- never touches staging without Adel's word.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story (US1 … US5 from spec.md)
- **⏸ Adel**: a gate. Show Adel the options (a samples page link and side-by-side sheet images)
  and wait for his pick before the tasks after it.

## Path conventions

As in 003: `apps/backend/`, `apps/storefront/`, `packages/*`, and now `tools/*`.

- Backend: unit tests `*.unit.spec.ts(x)` in `__tests__/` beside the code; module tests
  `src/modules/*/__tests__/service.spec.ts`; HTTP integration tests in
  `apps/backend/integration-tests/http/`; the panel's tests in
  `apps/backend/src/admin/widgets/__tests__/`.
- Emails: `apps/backend/src/emails/`, tests in `apps/backend/src/emails/__tests__/`, texts in
  `apps/backend/src/emails/messages/en.json` and `ar.json`.
- Storefront: tests `*.test.ts(x)` beside the code; browser tests in `apps/storefront/e2e/`, texts
  in `apps/storefront/src/messages/en.json` and `ar.json`.
- The stand-in is driven from tests through `apps/backend/integration-tests/paymob.ts` and
  `apps/storefront/e2e/paymob.ts` (T005).

---

## Phase 1: Setup (shared infrastructure) · PR 1

**Purpose**: the pretend Paymob every test uses, and the documents every phase adds to.

- [x] T001 [P] Add a "Feature 004" part to `docs/content-model.md` (002's columns) and a "Payments" section to the owner's guide `apps/backend/src/admin/README.md`, extended by later phases (paying online, recording, requesting, refunding, cancelling a paid order, the two settings)
- [x] T002 [P] Tests `tools/paymob-stand-in/src/__tests__/stand-in.test.ts` (Node's test runner, no dependencies): every call and page of contracts/paymob.md "The stand-in": an intention answers `id`, `intention_order_id`, `client_secret`; `/unifiedcheckout/` shows the amount and "Pay", "Decline", "Close"; "Pay" and "Decline" post a notice signed per contracts/paymob.md step 1 to `notification_url` and send the browser to `redirection_url`; refunds (succeed, or refuse with a message when asked), `api/auth/tokens`, the order inquiry; `POST /__test/notice` sends a notice again, late, or with a wrong HMAC, amount or order
- [x] T003 Implement `tools/paymob-stand-in/` (`package.json` named `@casamia/paymob-stand-in` with the workspace's `lint`, `typecheck`, `test` and `build` scripts, `src/server.mjs`, `Dockerfile`) to pass T002; add `tools/*` to `pnpm-workspace.yaml`
- [x] T004 Run the stand-in in `docker-compose.dev.yml` (port 8030, `host.docker.internal` for the backend), in CI's e2e job and the backend integration jobs in `.github/workflows/ci.yml`, and in `deploy/tests/compose.test.yml`; add the `PAYMOB_*` settings of contracts/paymob.md "Settings" to `apps/backend/.env.example` and `deploy/.env.example` (empty values, never real keys) and to CI's job settings (stand-in values)
- [x] T005 [P] Add the stand-in drivers `apps/backend/integration-tests/paymob.ts` and `apps/storefront/e2e/paymob.ts` (pay, decline or close an attempt; send a notice again, late or forged; read the refunds it received), and to `apps/backend/integration-tests/helpers.ts` a helper that places an order paid online

---

## Phase 2: Foundational (blocking prerequisites) · PR 1

**Purpose**: the order's money, the Paymob client, its HMAC check and the payment provider, and
Medusa's routes that would start a payment without our checks closed.

**⚠️ CRITICAL**: no user story work starts before this phase is done.

- [x] T006 [P] Unit test `apps/backend/src/lib/__tests__/order-money.unit.spec.ts`: contracts/money.md "Amounts", "The amount asked for", "Kept on cancellation" and "Refunds", all 20 examples, each also checking rule 9; the offered share rounded half up and the kept cap rounded down; refuses negative and non-whole amounts
- [x] T007 Implement `apps/backend/src/lib/order-money.ts` to pass T006 (inputs: the order's total, whether cancelled, data-model.md D35 `Order.metadata.cancel_kept`, the captures, the refunds marked data-model.md D35 `Refund.metadata.removed`, the `order_refund` rows of D32 when they exist) and add its 100% threshold to `apps/backend/coverage-thresholds.mjs`
- [x] T008 [P] Unit test `apps/backend/src/modules/paymob/__tests__/hmac.unit.spec.ts`: the 20 fields of contracts/paymob.md step 1 in order, nested fields, `true`/`false`, lower-case hex, constant-time compare; a wrong, missing or empty HMAC or secret is refused; a fixture notice signed by the stand-in (a real test-mode notice is added in T039)
- [x] T009 [P] Unit test `apps/backend/src/modules/paymob/__tests__/client.unit.spec.ts` against the running stand-in: the intention's body per contracts/paymob.md "Create an attempt" (piasters, `items` adding up to `amount`, `last_name`, `special_reference`, `notification_url`, `redirection_url`, `expiration`), the Unified Checkout address, the refund call (success, refusal with its message, a timeout read as `pending`), the token kept 50 minutes, the inquiry; a timeout or no settings gives `online_unavailable`
- [x] T010 Implement `apps/backend/src/modules/paymob/settings.ts`, `hmac.ts` and `client.ts` to pass T008 and T009 (research R1–R3, R7, R10)
- [x] T011 [P] Unit test `apps/backend/src/modules/paymob/__tests__/service.unit.spec.ts`: the provider per research R1: `initiatePayment` and `updatePayment` keep only data-model.md D29 `PaymentSession.data.intention_id`, `intention_order_id`, `client_secret` and `expires_at` (the attempt is made at Paymob by T026's hold, so the shopper's details never sit in the session); `authorizePayment` answers `captured` only when D29 `PaymentSession.data.transaction_id` is set, `pending` otherwise, and never calls Paymob; `capturePayment`, `cancelPayment` and `deletePayment` change nothing at Paymob; `refundPayment` calls the client; `getWebhookActionAndData` answers `not_supported`
- [x] T012 Implement the provider `apps/backend/src/modules/paymob/service.ts` and `index.ts` (identifier `paymob`), register it with the payment module in `apps/backend/src/config/modules.ts`, and add `pp_paymob_paymob` to the Egypt region in `apps/backend/src/workflows/seed/ensure-region.ts` (the seed adds it to an existing region, as 003's cash on delivery)
- [x] T013 [P] Integration test `apps/backend/integration-tests/http/store-closed-routes.spec.ts` (extend): `POST /store/payment-collections`, `POST /store/payment-collections/:id/payment-sessions` and `POST /store/payment-collections/:id/payment-sessions/:session_id` answer 404, and `POST /hooks/payment/pp_paymob_paymob` changes nothing (contracts/store-api.md "Medusa routes closed")
- [x] T014 Close those routes in `apps/backend/src/api/middlewares.ts` to pass T013

**Checkpoint**: the money rules at 100%, Paymob reachable through the provider, nothing can start a
payment around our checks.

---

## Phase 3: User Story 1 - A shopper pays online at checkout (Priority: P1) 🎯 MVP · PR 1

**Goal**: "Pay online" at checkout, the bag held while paying, the order placed only on Paymob's
confirmation (its verified notice, or its answer to our own question), paid, once; the return page; lost notices found; the order page's paid line
(FR-001 to FR-006, FR-010, FR-011, FR-012 for payments made twice, FR-022 "Order placed",
FR-024 in part).

**Independent Test**: quickstart Phase 1 steps 1–7 on the stand-in: pay, decline, close; the bag
held in another tab; twice at once; the same notice three times and forged ones; the stand-in
stopped.

### Gates

- [x] T015 [US1] ⏸ Adel: samples of checkout's "How would you like to pay?" (cash on delivery with 003's note, "Pay online" with the ways) and "Place order and pay"; the open payment on checkout and the bag ("Your payment is open on Paymob's page", "Return to payment", "Pay on delivery instead"); the paying page (confirming; still waiting after 2 minutes); "Your payment didn't go through"; "Paying online is not available right now"; the order page's payment part for an order paid online; the "Order placed" email's paid line and the team's "Money to refund" email; in both languages at 375 and 1440 px; then admin-or-code for each new text, recorded in `docs/content-model.md`

### Tests for User Story 1 ⚠️ write first

- [X] T016 [P] [US1] Integration test `apps/backend/integration-tests/http/store-place-online.spec.ts`: `POST /store/carts/:id/place` with `payment: "online"` per contracts/store-api.md: 003's checks first; answers `paymobUrl` for exactly the checkout's total (69,500, with a code and with a free-delivery offer too); writes data-model.md D33 `Cart.metadata.payment_hold` (`session_id`, `amount`, `until`) and reservations with D33 `ReservationItem.metadata.payment_hold`, and counts the code's use; sent again: the same `paymobUrl`, one attempt (FR-006); the stand-in stopped or no `PAYMOB_SECRET_KEY`: `online_unavailable` and no hold; `payment` missing: cash on delivery as 003; cash on delivery while a payment is open: `payment_open`
- [X] T017 [P] [US1] Integration test `apps/backend/integration-tests/http/store-payment-hold.spec.ts`: while held, `bag-lines`, the quantity and remove routes, `coupon`, the details and the shipping method answer `payment_open` and change nothing; `BagView.payment`; another shopper can't take the held one-of-a-kind piece or the code's last use; `POST …/payment/release` ends the hold, gives the reservations and the code's use back, and answers `placed` with the order when the stand-in says it was paid; a hold past `until` is ended by the inquiry job after asking the stand-in
- [X] T018 [P] [US1] Integration test `apps/backend/integration-tests/http/hooks-paymob.spec.ts`: every row of contracts/paymob.md "Handle once": a verified paid notice places the order (003's steps: language, page key, code taken off, stock records), captured in full, with data-model.md D29 `PaymentSession.data.transaction_id`, `method`, `card_last4` and `paid_at`, and its emails once; the same notice three times: one order, one payment, one email of each (SC-003); a wrong or missing HMAC: 401, nothing changes, logged without the body (SC-002); another amount, order or currency, or an amount in piasters: logged as `paymob_mismatch`, nothing changes (money example 20); declined: the hold ends, no order, no email, the code unused (FR-005); `pending`: nothing; a late notice on an unchanged bag after its hold ended: placed; on a bag already ordered with cash on delivery: recorded on that order, owed back, the team's "Money to refund"; on a bag changed since: refunded in full through the stand-in and logged for the team (`paymob_unmatched`; emails wait for Adel's texts, research R4); a second paid transaction on the same attempt (two tabs): recorded on the same order, owed back, the team told (FR-006); a body over 64 KB: 413
- [X] T019 [P] [US1] Integration test `apps/backend/integration-tests/http/store-cart-payment.spec.ts`: `GET /store/carts/:id/payment` answers `placed`, `pending`, `failed` and `none` per contracts/store-api.md; 20 seconds after the attempt it asks the stand-in, and a payment found there places the order (the notice never sent); an answer for another order, amount or currency places nothing and is logged, and query values in the request are never read as an answer (constitution II, 2.1.0); 240 an hour per bag (60 until phase 3's review); the job `apps/backend/src/jobs/paymob-inquiry.ts` places an order whose notice was lost and ends a hold past `until` with nothing paid (research R7)
- [X] T020 [P] [US5] Integration test `apps/backend/integration-tests/http/store-order-page.spec.ts` (extend) and `store-customer-orders.spec.ts` (extend): `OrderView.payment` per contracts/store-api.md phase 1: an order paid online shows `method: "online"`, one payment with its method and last four digits, `paid` 69,500, `stillToPay` 0; a cash-on-delivery order as before; money from `src/lib/order-money.ts`
- [X] T021 [P] [US1] Email tests `apps/backend/src/emails/__tests__/order-placed.unit.spec.tsx` and `new-order.unit.spec.tsx` (extend: "Paid online · EGP 69,500" with the way, in both languages; "Paid online" for the team) and `money-to-refund.unit.spec.tsx` (new, contracts/emails.md); `apps/backend/integration-tests/http/emails-order-placed.spec.ts` (extend): an order paid online sends its two emails once, read from Mailpit
- [X] T022 [P] [US1] Storefront unit tests: `apps/storefront/src/lib/checkout/schema.test.ts` (extend: `BagView.payment`, the online place answer, the payment states), `apps/storefront/src/app/api/checkout/place/route.test.ts` (extend: sends `payment`), `apps/storefront/src/app/api/checkout/payment/route.test.ts` and `apps/storefront/src/app/api/checkout/payment/release/route.test.ts` (new, contracts/routes.md)
- [X] T023 [P] [US1] Component and page tests: `apps/storefront/src/components/checkout/PaymentChoice.test.tsx` and `OpenPayment.test.tsx` (new), `Place.test.tsx` (extend: "Place order and pay" goes to `paymobUrl`; `online_unavailable` offers cash on delivery and keeps the bag; `?payment=failed` shows the message), the bag page with a payment open, `apps/storefront/src/app/[locale]/checkout/paying/page.test.tsx` (asks every 2 s for 2 minutes with fake timers; placed → the order page with `?placed=1`; failed → checkout; still pending → "We'll email you…"; Paymob's query values ignored); none of these pages has a card or wallet field (FR-003); `apps/storefront/src/headers.test.ts` (extend): the content security policy is unchanged, no Paymob script or frame allowed (contracts/routes.md "Security headers")
- [X] T024 [P] [US5] Component test `apps/storefront/src/components/order/OrderPayment.test.tsx` (new) and `OrderView.test.tsx` (extend): "Paid online · EGP 69,500" with the way and date, nothing left to pay; cash on delivery as 003; both languages
- [X] T025 [P] [US1] Playwright `apps/storefront/e2e/pay-online.spec.ts` (its own project, beside `checkout`): quickstart Phase 1 steps 1–7 in English and Arabic on the stand-in; axe on checkout with "Pay online", the open payment note and the paying page at 375, 768, 1440 and 2560 px; no request from Casamia's pages carries a card or wallet detail, and no Paymob script or frame loads on them (FR-003)

### Implementation for User Story 1

- [X] T026 [US1] Add the workflows `apps/backend/src/workflows/payment-hold/index.ts`: hold (a `pp_paymob_paymob` session on the bag's collection, data-model.md D29; D33 `Cart.metadata.payment_hold`; reservations with D33 `ReservationItem.metadata.payment_hold`; the code's use registered; each step undone if a later one fails) and release (all of it given back) (research R4)
- [X] T027 [US1] Change `apps/backend/src/api/store/carts/[id]/place/route.ts` and `validators.ts` for `payment` (research R4, contracts/store-api.md); add `payment_open` to the bag-changing routes through `apps/backend/src/api/checks/payment-open.ts` in `apps/backend/src/api/middlewares.ts`; add `payment` to the `BagView` in `apps/backend/src/lib/bag-view.ts`
- [X] T028 [US1] Let `apps/backend/src/workflows/place-order/index.ts` take the session's provider from its caller (cash on delivery stays the default), keeping 003's steps
- [X] T029 [US1] Add the workflow `apps/backend/src/workflows/confirm-paymob/index.ts`: each outcome of contracts/paymob.md "Handle once" (research R4, R5): write D29 `PaymentSession.data.transaction_id`, `method`, `card_last4`, `paid_at`; hand the hold to the order and place it with T028; capture in full; a late notice recorded on the bag's order or refunded in full; emit `casamia.payment.owed_back` when owed back (`src/lib/order-money.ts`) rises above 0
- [X] T030 [US1] Add the route `apps/backend/src/api/hooks/paymob/route.ts` (verify, match, run T029 once per `obj.id`, 64 KB limit, 200 once verified) per contracts/paymob.md
- [X] T031 [US1] Add the routes `apps/backend/src/api/store/carts/[id]/payment/route.ts` (GET, with the 20-second inquiry and its limit) and `apps/backend/src/api/store/carts/[id]/payment/release/route.ts`, and the job `apps/backend/src/jobs/paymob-inquiry.ts` (every 5 minutes) (research R6, R7)
- [X] T032 [US5] Give `OrderView.payment` its phase 1 shape in `apps/backend/src/lib/order-view.ts` from `src/lib/order-money.ts` (contracts/store-api.md), for the order page and the account's order
- [X] T033 [US1] Emails: "Paid online" in `apps/backend/src/emails/order-placed.tsx` and `new-order.tsx`; the new `apps/backend/src/emails/money-to-refund.tsx` and its subscriber `apps/backend/src/subscribers/payment-owed-back.ts`; texts in `messages/en.json` and `ar.json` (contracts/emails.md)
- [X] T034 [P] [US1] Storefront data and handlers: `apps/storefront/src/lib/checkout/schema.ts`, `apps/storefront/src/app/api/checkout/place/route.ts` (changed), `apps/storefront/src/app/api/checkout/payment/route.ts` and `apps/storefront/src/app/api/checkout/payment/release/route.ts` (contracts/routes.md)
- [X] T035 [US1] Implement per Adel's pick `apps/storefront/src/components/checkout/PaymentChoice.tsx`, `OpenPayment.tsx` (on checkout and the bag page), the changes to `Place.tsx` and `CheckoutScreen.tsx`, and the page `apps/storefront/src/app/[locale]/checkout/paying/page.tsx`; texts in `apps/storefront/src/messages/en.json` and `ar.json`
- [X] T036 [US5] Implement per Adel's pick `apps/storefront/src/components/order/OrderPayment.tsx` in `OrderView.tsx`
- [X] T037 [US1] Add the `pay-online` Playwright project to `apps/storefront/playwright.config.ts` and its own step to CI's e2e job in `.github/workflows/ci.yml`
- [X] T038 [US1] Run `specs/004-paymob-payments/quickstart.md` Phase 1 steps 1–7 by hand on the stand-in and note the result in the PR
- [ ] T039 [US1] ⏸ Adel's test keys (and his word for staging): quickstart Phase 1 step 8; confirm each **check in test mode** item of contracts/paymob.md and correct the contract and code where Paymob differs; add the recorded real notice as a second fixture in T008's test. Without the keys yet, this task moves to T117 and the PR says so (moved to T117 on 25 Dec 2026: no keys yet)
- [X] T040 [US1] Record in `docs/decisions.md` "Still open" what is left for Paymob (live keys before launch, feature 006)

**Checkpoint**: PR 1 complete. Shoppers pay online; only Paymob's confirmation (its verified
notice, or its answer to our own question) places a paid order, once.

---

## Phase 4: User Story 3 - The team records payments taken by hand (Priority: P1) · PR 2

**Goal**: record payments (cash or card machine at the showroom, cash on delivery, bank transfer),
remove one made by mistake, the cash collected at delivery, every payment and the totals on the
panel and the order page, "Payment received"; Medusa's own capture and mark-as-paid closed (FR-013
to FR-016, FR-022 "payment received", FR-024 and FR-025 in part).

**Independent Test**: quickstart Phase 2: 10,000 cash then 30,000 by card machine (example 6); a
mistake removed (example 7); the cash collected at delivery (example 3).

### Gates

- [X] T041 [US3] ⏸ Adel: samples of the panel's "Payments" part (each payment, paid, still to pay, owed back), the "Record payment" form, "Remove" with its confirmation and a removed payment shown struck through, "Mark delivered" asking for the cash collected, the order page's list of payments, and the "Payment received" email; in both languages where the customer sees it; then admin-or-code for each new text

### Tests for User Story 3 ⚠️ write first

- [X] T042 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-order-payments.spec.ts`: `POST /admin/orders/:id/payments` per contracts/admin-api.md: a payment collection of its own, captured at once, with data-model.md D30 `PaymentCollection.metadata.recorded` (`way`, `paid_on`, `note`) and the capture's `created_by`; refused: an amount of 0 or above still to pay (`too_much`), nothing to pay, a date in the future, a note over 500 characters, a cancelled order; two at once: one recorded, the other answers from the state left (SC-003); paid in full cancels 003's cash-on-delivery authorization; `DELETE /admin/orders/:id/payments/:collectionId` writes a refund with D35 `Refund.metadata.removed`, keeps who and when, refuses a Paymob payment (`online_payment`) and a second removal; `GET /admin/orders/:id/casamia` answers `PanelMoney` with contracts/money.md examples 6 and 7; signed out: 401
- [X] T043 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-mark-delivered.spec.ts` (extend): with money still to pay, `collected` is required and must equal it, and is recorded as `cash_on_delivery` in the same step (FR-014, example 3); with nothing to pay it is refused; an order paid online is marked delivered as before
- [X] T044 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-closed-money-routes.spec.ts`: `POST /admin/payments/:id/capture`, `POST /admin/payment-collections` and `POST /admin/payment-collections/:id/mark-as-paid` answer 403 `use_casamia_panel`; `apps/backend/integration-tests/http/admin-order-payment-cancel.spec.ts` (003's, change its capture step to the panel's "Record payment")
- [X] T045 [P] [US5] Integration test `apps/backend/integration-tests/http/store-order-page.spec.ts` (extend): recorded and removed payments in `OrderView.payment.payments`, oldest first, with `paid` and `stillToPay` per examples 6 and 7
- [X] T046 [P] [US3] Email tests `apps/backend/src/emails/__tests__/payment-received.unit.spec.tsx` (new) and `order-delivered.unit.spec.tsx` (extend: "Paid in full"); `apps/backend/integration-tests/http/emails-order-status.spec.ts` (extend): a recorded payment sends "Payment received" once; cash recorded at delivery sends none, "Order delivered" says paid
- [X] T047 [P] [US3] Panel test `apps/backend/src/admin/widgets/__tests__/casamia-order.unit.spec.tsx` (extend): the "Payments" part, "Record payment" with its checks, "Remove" with its confirmation, "Mark delivered" asking for the cash
- [X] T048 [P] [US5] Component test `apps/storefront/src/components/order/OrderPayment.test.tsx` (extend): several payments, a removed one struck through, paid and still to pay, both languages
- [X] T049 [P] [US3] Playwright `apps/storefront/e2e/order-payments.spec.ts` (its own project: it uses the admin): quickstart Phase 2 steps 1–3 through the panel and the order page in English and Arabic; axe on the order page's payment part

### Implementation for User Story 3

- [X] T050 [US3] Add the workflows `apps/backend/src/workflows/record-payment/index.ts` (a collection on the order with data-model.md D30 `PaymentCollection.metadata.recorded`, marked paid by the manual provider; 003's authorization cancelled once paid in full) and `apps/backend/src/workflows/remove-payment/index.ts` (a refund of the whole payment with D35 `Refund.metadata.removed`) (research R8)
- [X] T051 [US3] Add the routes `apps/backend/src/api/admin/orders/[id]/payments/route.ts` and `apps/backend/src/api/admin/orders/[id]/payments/[collectionId]/route.ts` with `validators.ts`, under the order's lock
- [X] T052 [US3] Add `PanelMoney` to `apps/backend/src/api/admin/orders/[id]/casamia/route.ts` from `src/lib/order-money.ts`
- [X] T053 [US3] Change `apps/backend/src/api/admin/orders/[id]/mark-delivered/route.ts` and its workflow `apps/backend/src/workflows/mark-delivered/index.ts` for `collected` (FR-014)
- [X] T054 [US3] Close Medusa's capture, payment-collection and mark-as-paid routes in `apps/backend/src/api/middlewares.ts` (contracts/admin-api.md)
- [X] T055 [US5] Add recorded and removed payments to `OrderView.payment` in `apps/backend/src/lib/order-view.ts`
- [X] T056 [US3] Add `apps/backend/src/emails/payment-received.tsx`, "Paid in full" in `order-delivered.tsx`, the event `casamia.payment.received` from T050 and its subscriber `apps/backend/src/subscribers/payment-received.ts`; texts
- [X] T057 [US3] Implement per Adel's pick the panel's "Payments" part in `apps/backend/src/admin/widgets/casamia-order.tsx`
- [X] T058 [US5] Implement per Adel's pick the payments list in `apps/storefront/src/components/order/OrderPayment.tsx`
- [X] T059 [US3] Add the `order-payments` Playwright project and its CI step; extend the owner's guide `apps/backend/src/admin/README.md` ("Recording a payment", "Removing a mistake")
- [X] T060 [US3] Run quickstart Phase 2 by hand and note the result in the PR

**Checkpoint**: PR 2 complete. Every payment taken by hand is on its order, and the order always
shows what is paid and what is left.

---

## Phase 5: User Story 2 - The team asks for a payment on a cash-on-delivery order (Priority: P1) · PR 3

**Goal**: "Request payment" with the share offered and changeable, the email and the link, "Send on
WhatsApp" and "Copy link", the pay page and its return page, paid online or at the showroom, links
that end, the two settings (FR-007 to FR-009, FR-022 "payment requested", FR-023, FR-024 and
FR-025 in part, FR-026).

**Independent Test**: quickstart Phase 3: Karim's 25,547 requested, changed, sent on WhatsApp,
paid through the link (example 2); another paid at the showroom; a link that ended; the settings.

### Gates

- [X] T061 [US2] ⏸ Adel: samples of "Request payment" on the panel (the amount offered and changed), the waiting request with "Send on WhatsApp" and "Copy link", the WhatsApp message's words in both languages, the pay page (waiting, paid, ended, replaced, a wrong link) and its return page, the order page's waiting request with "Pay now", the "Payment requested" and team's "Requested payment paid" emails, and the two settings on "Casamia settings"; then admin-or-code for each new text — https://claude.ai/artifact/WHP5Ye4gQdvNdEEfxzdYgN (25 Dec 2026): A A B A A A A A, and A for the stock choice (its own PR after this one)

### Tests for User Story 2 ⚠️ write first

- [X] T062 [P] [US2] Module test `apps/backend/src/modules/payment-request/__tests__/service.spec.ts`: data-model.md D31 `payment_request.id` (prefix `preq`), `payment_request.amount`, `payment_request.key_hash` (unique), `payment_request.expires_at`, `payment_request.status` (the four values, starts `waiting`), `payment_request.created_by`; the links to the order and to the payment collection
- [X] T063 [P] [US2] Unit test `apps/backend/src/lib/__tests__/request-key.unit.spec.ts`: the link's key made from the request's id and `COOKIE_SECRET` as `src/lib/order-key.ts` makes the order page's, only its SHA-256 kept, compared in constant time (data-model.md D31 `payment_request.key_hash`)
- [X] T064 [P] [US2] Integration test `apps/backend/integration-tests/http/admin-payment-requests.spec.ts`: `POST /admin/orders/:id/payment-requests` per contracts/admin-api.md: the share offered per contracts/money.md (examples 2, 4, 5) and data-model.md D34 `Store.metadata.payment_share_percent`; any whole amount from 1 to still to pay; a new request replaces the waiting one (`replaced`, its link ends, its collection cancelled); `expires_at` from D34 `Store.metadata.payment_link_days`; refused: nothing to pay, too much, a cancelled order, an order paid online in full; `PanelMoney.request` with the link and the `wa.me` address (the order's mobile, the message in the order's language); two at once: one waiting request; "Payment requested" sent once; the waiting request recorded as paid at the showroom with `requestId` turns `paid` and its link ends (US2 scenario 6)
- [X] T065 [P] [US2] Integration test `apps/backend/integration-tests/http/store-payment-requests.spec.ts`: `GET`, `POST …/pay` and `GET …/payment` per contracts/store-api.md: a wrong id or key: 404, the same for both; `pay` opens a stand-in attempt for the request's amount on its collection, the same one while it is open; paid on the stand-in: the request `paid`, the collection captured with D29's data, "Payment received" and "Requested payment paid" once; `ended` for a request paid, ended or replaced; 10 an hour per request; a payment through a link that ended while it was being paid counts towards the order (example 19); an attempt opened before the order was cancelled and paid after: recorded on the order, owed back, the team told, the order still cancelled (FR-012)
- [X] T066 [P] [US2] Integration test (in `apps/backend/integration-tests/http/store-payment-requests.spec.ts`, beside the paying it guards): the job `apps/backend/src/jobs/payment-requests-expire.ts` turns a waiting request past `expires_at` to `ended` and cancels its collection; 003's "Accept and cancel" ends a waiting request
- [X] T067 [P] [US2] Integration test `apps/backend/integration-tests/http/admin-casamia-settings.spec.ts` (extend): `paymentSharePercent` 1–100 and `paymentLinkDays` 1–30, empty meaning 30 and 7, other store metadata kept (data-model.md D34 `Store.metadata.payment_share_percent`, `Store.metadata.payment_link_days`)
- [X] T068 [P] [US5] Integration test `apps/backend/integration-tests/http/store-order-page.spec.ts` (extend): `OrderView.payment.request` while waiting, `request` null once paid, ended or replaced
- [X] T069 [P] [US2] Email tests `apps/backend/src/emails/__tests__/payment-requested.unit.spec.tsx` and `requested-payment-paid.unit.spec.tsx` (new): the amount, the pay link, until when, the order page link, both languages for the customer
- [X] T070 [P] [US2] Panel tests `apps/backend/src/admin/widgets/__tests__/casamia-order.unit.spec.tsx` (extend: "Request payment", the waiting request, "Send on WhatsApp" opens the `wa.me` address in a new tab, "Copy link") and `casamia-settings.unit.spec.tsx` (extend: the two fields)
- [X] T071 [P] [US2] Storefront tests: `apps/storefront/src/lib/pay/schema.test.ts`, the handlers (both in `apps/storefront/src/app/api/pay/[id]/[key]/route.test.ts`), the pages `apps/storefront/src/app/[locale]/pay/[id]/[key]/page.test.tsx` and `apps/storefront/src/app/[locale]/pay/[id]/[key]/done/page.test.tsx` (each state, both languages, `noindex`), and `OrderPayment.test.tsx` (extend: the waiting request with "Pay now", an ended one)
- [X] T072 [P] [US2] Playwright `apps/storefront/e2e/pay-request.spec.ts` (its own project): quickstart Phase 3 steps 1–4 in English and Arabic, the link read from Mailpit; axe on the pay page and the order page's request at 375, 768, 1440 and 2560 px

### Implementation for User Story 2

- [X] T073 [US2] Add the module `apps/backend/src/modules/payment-request/` (model per data-model.md D31 `payment_request.id`, `amount`, `key_hash`, `expires_at`, `status`, `created_by`; service; `index.ts`), register it in `apps/backend/src/config/modules.ts`, and generate its migration
- [X] T074 [US2] Add the links `apps/backend/src/links/payment-request-order.ts` and `apps/backend/src/links/payment-request-payment-collection.ts` and generate their migrations
- [X] T075 [US2] Add `apps/backend/src/lib/request-key.ts` to pass T063
- [X] T076 [US2] Add the workflow `apps/backend/src/workflows/request-payment/index.ts` (a request and its collection; the waiting one replaced; the email event) and extend `apps/backend/src/workflows/record-payment/index.ts` for `requestId`
- [X] T077 [US2] Extend `apps/backend/src/workflows/confirm-paymob/index.ts` for a request's attempt (contracts/paymob.md "Handle once"), and add the workflow `apps/backend/src/workflows/request-payment/start-payment.ts` that opens a `pp_paymob_paymob` session on the request's own collection (data-model.md D29) for `…/pay`
- [X] T078 [US2] Add the routes `apps/backend/src/api/admin/orders/[id]/payment-requests/route.ts` and `apps/backend/src/api/store/payment-requests/[id]/[key]/route.ts`, `…/pay/route.ts`, `…/payment/route.ts` with validators and limits
- [X] T079 [US2] Add the job `apps/backend/src/jobs/payment-requests-expire.ts` (every 15 minutes), and end a waiting request when an order is cancelled in `apps/backend/src/workflows/hooks/cancel-request-accepted.ts` (in the cancel itself, not a subscriber after it, so its link can't be paid in between)
- [X] T080 [US2] Add the two settings (data-model.md D34 `Store.metadata.payment_share_percent`, `Store.metadata.payment_link_days`) to `apps/backend/src/api/admin/casamia-settings/route.ts` and `validators.ts`
- [X] T081 [US2] Add `request` to `PanelMoney` and `OrderView.payment` (`apps/backend/src/api/admin/orders/[id]/casamia/route.ts`, `apps/backend/src/lib/order-view.ts`)
- [X] T082 [US2] Add the emails `apps/backend/src/emails/payment-requested.tsx` and `requested-payment-paid.tsx`, the subscriber `apps/backend/src/subscribers/payment-request-created.ts`, the team's email on `casamia.payment.received` for a request; texts
- [X] T083 [US2] Implement per Adel's pick the panel's "Request payment", the waiting request, "Send on WhatsApp" and "Copy link" in `apps/backend/src/admin/widgets/casamia-order.tsx`, and the two fields in `apps/backend/src/admin/widgets/casamia-settings.tsx`
- [X] T084 [US2] Implement per Adel's pick `apps/storefront/src/lib/pay/`, the handlers under `apps/storefront/src/app/api/pay/`, the pages `apps/storefront/src/app/[locale]/pay/[id]/[key]/page.tsx` and `done/page.tsx`, and the waiting request with "Pay now" in `OrderPayment.tsx`; texts
- [X] T085 [US2] Add the `pay-request` Playwright project and its CI step; extend the owner's guide ("Asking for a payment", "Sending the link on WhatsApp", the two settings)
- [X] T086 [US2] Run quickstart Phase 3 by hand (step 5 with a one-off `medusa exec` script that moves `expires_at` into the past, kept in the PR description, not in the repo) and note the result in the PR

**Checkpoint**: PR 3 complete. The team asks for a payment and the customer pays it online or at
the showroom.

---

## Phase 6: User Story 4 - The team refunds and settles a cancelled paid order (Priority: P2) · PR 4

**Goal**: refunds through Paymob (with a failed one's reason and "Try again") or by bank transfer
(to send, then sent), money given back on an order not cancelled, the cancel of a paid order with
the amount kept, Medusa's refund and paid-order cancel closed, the refund emails (FR-017 to
FR-021, FR-022 "refund", FR-024 and FR-025 in part).

**Independent Test**: quickstart Phase 4: example 10 (all back), example 11 (30% kept), examples 12
and 13 (bank transfer), example 17 (a failed refund), example 15 (given back), example 8's extra
payment refunded.

### Gates

- [X] T087 [US4] ⏸ Adel: samples of the panel's "Refund" step (amount, way, which payment), a pending, failed (with Paymob's reason and "Try again") and to-send refund with "Record as sent", the cancel step of "Accept and cancel" and the new "Cancel order" (what is kept, what goes back and how), the order page's refunds and kept amount, the "Refund" email and the changed "Order cancelled" email; then admin-or-code for each new text. **As done (25 Dec 2026)**: no samples; Adel was away and asked for the recommended options to be taken, recorded in `docs/decisions.md` and listed in the PR, with screenshots for their review

### Tests for User Story 4 ⚠️ write first

- [X] T088 [P] [US4] Module test `apps/backend/src/modules/order-refund/__tests__/service.spec.ts`: data-model.md D32 `order_refund.id` (prefix `oref`), `order_refund.amount`, `order_refund.way`, `order_refund.reason`, `order_refund.status` (each with its values), `order_refund.failure`, `order_refund.sent_at`, `order_refund.created_by`, `order_refund.sent_by`; the link to the order
- [X] T089 [P] [US4] Integration test `apps/backend/integration-tests/http/admin-refunds.spec.ts`: `POST /admin/orders/:id/refunds` per contracts/admin-api.md and contracts/money.md "Refunds": through the stand-in up to what can still go back on that payment, a seven payment in full only; `reason` `overpaid` up to owed back (example 9), else `given_back` (examples 15, 16); Paymob refuses: `failed` with its `failure`, owed back shows it again (example 17); `retry` sends it with a new idempotency key; by bank transfer, only money owed back (a `given_back` bank transfer refused): `to_send`, then `sent` writes the Medusa refund with data-model.md D35 `Refund.metadata.order_refund_id` and `sent_by`; a Paymob refund notice turns a `pending` refund `sent`; two at once: one refund; "Refund" sent once when sent
- [X] T090 [P] [US4] Integration test `apps/backend/integration-tests/http/admin-cancel-paid.spec.ts`: "Accept and cancel" and `POST /admin/orders/:id/cancel-paid` with `kept` per the validation rules of data-model.md (0 up to floor 30% and what was paid less refunds, a refund made before the cancel included; `too_much_kept`), D35 `Order.metadata.cancel_kept` written; the rest back online first, newest payment first, then a `to_send` bank transfer (examples 10, 11, 12, 18); Medusa records only the refunds made, never its own full refund (FR-021); the reservations released, `order.canceled` emitted, a waiting cancel request answered as 003's hook does, a waiting payment request ended; a Paymob refund that fails leaves the order cancelled and the refund `failed`; a payment arriving after the cancel: recorded, owed back, the team told, the order still cancelled (FR-012); nothing paid: no `kept`, 003's cancel (US4 scenario 6); `apps/backend/integration-tests/http/admin-order-payment-cancel.spec.ts` (003's, extend: a paid order cancelled through the panel records no refund it didn't make)
- [X] T091 [P] [US4] Integration test `apps/backend/integration-tests/http/admin-closed-money-routes.spec.ts` (extend): `POST /admin/payments/:id/refund` answers 403 `use_casamia_panel`, and `POST /admin/orders/:id/cancel` for an order with money paid too; with nothing paid it still cancels
- [X] T092 [P] [US5] Integration test `apps/backend/integration-tests/http/store-order-page.spec.ts` (extend): `refunds` (a failed one shown as pending to the customer), `refunded` and `kept` in `OrderView.payment`
- [X] T093 [P] [US4] Email tests `apps/backend/src/emails/__tests__/refund.unit.spec.tsx` (new: Paymob, bank transfer, both languages) and `order-cancelled.unit.spec.tsx` (extend: what is kept and what comes back and how)
- [X] T094 [P] [US4] Panel test `apps/backend/src/admin/widgets/__tests__/casamia-order.unit.spec.tsx` (extend): "Refund", "Try again", "Record as sent", and the cancel step with what is kept
- [X] T095 [P] [US5] Component test `apps/storefront/src/components/order/OrderPayment.test.tsx` (extend): refunds and the kept amount, both languages
- [X] T096 [P] [US4] Playwright `apps/storefront/e2e/refunds.spec.ts` (its own project): quickstart Phase 4 steps 1–5 through the panel and the order page in English and Arabic; axe on the order page's refunds

### Implementation for User Story 4

- [X] T097 [US4] Add the module `apps/backend/src/modules/order-refund/` (model per data-model.md D32 `order_refund.id`, `amount`, `way`, `reason`, `status`, `failure`, `sent_at`, `created_by`, `sent_by`; service; `index.ts`), register it, add the link `apps/backend/src/links/order-refund-order.ts`, and generate the migrations
- [X] T098 [US4] Feed the `order_refund` rows into `apps/backend/src/lib/order-money.ts` (refunded, held, given back) with T006's examples 9–18 still passing
- [X] T099 [US4] Add the workflow `apps/backend/src/workflows/refund/index.ts`: through Paymob with Medusa's refund workflow and an idempotency key, the `order_refund` turning `sent`, `pending` or `failed`; by bank transfer `to_send`, then `sent` with the Medusa refund marked D35 `Refund.metadata.order_refund_id`, written without calling Paymob (research R10). **As built**: our own flow asks Paymob, not Medusa's refund workflow, and a refund still `pending` is never sent again in place of an idempotency key (research R10, "As built")
- [X] T100 [US4] Add the workflow `apps/backend/src/workflows/cancel-paid-order/index.ts`: D35 `Order.metadata.cancel_kept`, the refunds of T099, then Medusa's own cancel steps without its automatic refund of every captured payment (research R11), and the answer to a waiting cancel request as `apps/backend/src/workflows/hooks/cancel-request-accepted.ts` does
- [X] T101 [US4] Add the routes `apps/backend/src/api/admin/orders/[id]/refunds/route.ts`, `…/refunds/[refundId]/retry/route.ts`, `…/refunds/[refundId]/sent/route.ts` and `apps/backend/src/api/admin/orders/[id]/cancel-paid/route.ts` with validators (its own path: Medusa's `…/cancel` stays Medusa's); give 003's accept route `kept` and T100 when money was paid
- [X] T102 [US4] Close Medusa's refund route, and its cancel for an order with money paid, in `apps/backend/src/api/middlewares.ts`
- [X] T103 [US4] Handle Paymob's refund notices in `apps/backend/src/workflows/confirm-paymob/index.ts` (contracts/paymob.md, the refund row)
- [X] T104 [US4] Add `refunds`, `refunded` and `kept` to `PanelMoney` and `OrderView.payment`
- [X] T105 [US4] Add the email `apps/backend/src/emails/refund.tsx`, its subscriber `apps/backend/src/subscribers/refund-sent.ts`, and the kept and refunded lines in `order-cancelled.tsx`; texts
- [X] T106 [US4] Implement per Adel's pick the panel's refund and cancel steps in `apps/backend/src/admin/widgets/casamia-order.tsx`
- [X] T107 [US5] Implement per Adel's pick the refunds and kept amount in `apps/storefront/src/components/order/OrderPayment.tsx`
- [X] T108 [US4] Add the `refunds` Playwright project and its CI step; extend the owner's guide ("Refunding", "Cancelling a paid order"); in `docs/decisions.md` "Still open", close the feature 003 review's refund finding
- [X] T109 [US4] Run quickstart Phase 4 by hand and note the result in the PR

**Checkpoint**: PR 4 complete. Every refund goes back the way the money came, and nothing is
refunded or kept without the team.

---

## Phase 7: Polish & cross-cutting concerns · PR 5

- [X] T110 [P] Playwright `apps/storefront/e2e/keyboard-purchase.spec.ts` (extend): a purchase with "Pay online" by keyboard alone in English and Arabic, through the stand-in, a visible focus mark at every step; the pay page by keyboard
- [X] T111 [P] Playwright `apps/storefront/e2e/responsive.spec.ts` (extend): checkout with "Pay online", the paying page, the pay page and the order page's payment part fit at 375, 768, 1440 and 2560 px in both languages, nothing sideways (done in the pages' own specs, which already open them: `pay-online.spec.ts`, `pay-request.spec.ts`, `order-payments.spec.ts` and `refunds.spec.ts`, with one shared `fits` in `fixtures.ts`; `responsive.spec.ts` has the pay page of a link cut short)
- [X] T112 [P] Speed checks in `apps/storefront/e2e/lcp.spec.ts` (extend): from "Place order and pay" to the paid order page in under 2 minutes on a slow phone profile (SC-001); a request made in under 1 minute and its email in Mailpit within 2 (SC-005); a stand-in refund shown on the order within 5 minutes (SC-007)
- [X] T113 [P] Deploy tests `deploy/tests/post-deploy.test.ts` and `emails.test.ts` (extend): an order paid online through the stand-in after a deploy, its emails, and `/hooks/paymob` refusing a forged notice
- [X] T114 Write `specs/004-paymob-payments/checklists/success-criteria.md`: SC-001 to SC-007, each with its test and evidence
- [X] T115 Update `docs/tech-spec.md` (Payments with Paymob, as built), the owner's guide and `deploy/README.md` (the `PAYMOB_*` settings, typed by Adel on the server with the helper, never printed)
- [X] T116 Set up a fresh clone from the guides with the stand-in and run quickstart Phases 1–4; fix any step that doesn't work as written (26 Dec 2026, on a clone with its own database: the four payment specs and `keyboard-purchase.spec.ts`, and by hand the steps they don't cover: 2.4, 3.5, 3.6, 4.2's refusal, 4.4, 4.6 and 4.7. Corrected: the emails looked for by order number also found another database's order 282 for 28 (`e2e/mailpit.ts` now takes the address too); Phase 3 step 5, whose script was never in the repo, `apps/backend/README.md` and the root `README.md`)
- [ ] T117 ⏸ Adel's test keys, if T039 waited: T039 now, and that Paymob's inquiry lists the refunds made on a payment (contracts/paymob.md "Refund")
- [ ] T118 ⏸ Adel's word: update staging (backup first, migrations, the seed adding `pp_paymob_paymob`), Adel types the Paymob test keys with the helper, and run quickstart Phase 5 step 3 with real test-mode payments and refunds
- [ ] T119 ⏸ Adel: his review on his phone and his 2560 px screen in both languages (SC-006); changes he asks for go in this PR

---

## Dependencies & execution order

### Phase dependencies

- Setup and Foundational (PR 1) come first: the stand-in, the money rules and the provider.
- US1 (PR 1) before every other story: it brings the notice route, the provider's sessions and the
  order page's payment part.
- US3 (PR 2) before US2 (PR 3): a request paid at the showroom is a recorded payment, and the
  panel's payment part is US3's.
- US4 (PR 4) after US2 and US3: refunds and cancels settle money recorded either way and end
  waiting requests.
- US5's tasks sit in each PR beside the story they show.
- One PR at a time, in plan.md's order. Polish closes PR 5.

### Inside each story

Gates (⏸) → tests (failing) → models and migrations → lib and workflows → routes → admin panel →
emails → storefront → quickstart by hand.

### Parallel opportunities

Tasks marked [P] in one story touch different files: a story's tests can be written together, and
the storefront's handlers beside the backend's routes once the contracts are fixed.

## Parallel example: User Story 1

```text
After Foundational and the gate T015, write the tests together:
  T016 T017 T018 T019 T020 T021 (backend)
  T022 T023 T024 (storefront) · T025 (browser)
Then: T026 → T027 ∥ T028 → T029 → T030 → T031, with T032 T033 T034 beside them
  → T035 ∥ T036 → T037 → T038
```

## Parallel example: User Story 2

```text
After the gate T061, write the tests together: T062 … T072
Then: T073 → T074 → T075 ∥ T080 → T076 → T077 → T078 → T079
  → T081 → T082 ∥ T083 ∥ T084 → T085 → T086
```

## Parallel example: User Story 4

```text
After the gate T087, write the tests together: T088 … T096
Then: T097 → T098 → T099 → T100 → T101 ∥ T102 ∥ T103 → T104 → T105 ∥ T106 ∥ T107 → T108 → T109
```

## Implementation strategy

### MVP first

PR 1 (US1) is paying online on its own: shoppers pay by card, Apple Pay, wallet or installments,
and only Paymob's confirmation (its verified notice, or its answer to our own question) places a
paid order. Nothing launches before feature 006.

### Incremental delivery

1. PR 1: paying online (US1) → the team can already see paid online orders.
2. PR 2: recording payments (US3) → showroom and delivery money on the order.
3. PR 3: asking for a payment (US2) → custom orders secured before the workshop starts.
4. PR 4: refunds and cancels (US4) → every paid order can be settled.
5. PR 5: polish, staging with the test keys, Adel's review.

## Notes

- [P] tasks = different files, no dependencies on unfinished tasks.
- Every test must fail before its code exists; run the whole suite before each PR.
- Every new data field cites `data-model.md` (D29–D35); any change to them goes back to Adel.
- The stand-in only stands in for Paymob in tests; the real checks with Adel's test keys are T039
  or T117 and T118.
