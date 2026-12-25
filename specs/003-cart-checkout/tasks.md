---
description: "Task list for feature 003 – Cart and checkout"
---

# Tasks: Cart and checkout

**Input**: Design documents from `specs/003-cart-checkout/` (plan.md, spec.md, research.md,
data-model.md, contracts/, quickstart.md)

**Prerequisites**: plan.md, spec.md, research.md, data-model.md (D17–D26 and D26a approved by Adel
on 20 Dec 2026), contracts/

**Tests**: REQUIRED. The constitution (V) and CLAUDE.md ask for unit, integration, Playwright and
accessibility tests in the same PR, written with or before the code. In each story the test tasks
come first and must fail before the code they cover exists. Coverage ≥ 99% per workspace, 100% on
money code: `apps/backend/src/lib/bag-money.ts`, `apps/backend/src/lib/delivery-offers.ts`,
`apps/backend/src/workflows/hooks/round-coupon.ts`, plus 002's money code as it is. Every example
in `contracts/pricing.md` is a test. Emails are read from Mailpit, never mocked. No skipped,
weakened or mocked-away tests, no coverage exclusions. When a test cannot pass honestly, stop and
ask Adel.

**Organization**: tasks are grouped by user story. Each story is delivered by one of the 7 pull
requests in plan.md "Phases".

## How the task sections map to delivery phases (one PR each)

`/speckit-implement Phase N only` means delivery phase N of plan.md. Do exactly these sections,
then stop, commit, push and open the PR:

| Delivery phase (PR) | Task sections | Task IDs |
|---|---|---|
| 1. The bag | Phase 1 Setup, Phase 2 Foundational, Phase 3 US1 | T001–T025 |
| 2. Checkout and the order | Phase 4 US2 (with US3's delivery fees, settings and order panel) | T026–T062 |
| 3. Handling and following orders | Phase 5 US3, Phase 6 US4 | T063–T083 |
| 4. Coupon codes and free-delivery offers | Phase 7 US5 | T084–T101 |
| 5. Accounts and the wishlist | Phase 8 US6, Phase 9 US7 | T102–T126 |
| 6. Newsletter and reviews | Phase 10 US8, Phase 11 US9 | T127–T143 |
| 7. Polish and staging | Phase 12 Polish | T144–T152 |

Every PR also:
- shows Adel the samples before building any page, admin panel or email it adds (⏸);
- asks admin-or-code for every new text and records it in `docs/content-model.md`;
- lists any improvement over the approved design for Adel;
- generates the migration of any new module or link with `medusa db:generate`;
- passes CI with no skipped tests.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story (US1 … US9 from spec.md)
- **⏸ Adel**: a gate. Show Adel the options (a samples page link) and wait for his pick before
  the tasks after it.

## Path conventions

Monorepo per plan.md: `apps/backend/`, `apps/storefront/`, `packages/*`. As in 002:
- Backend: unit tests `*.unit.spec.ts(x)` in `__tests__/` beside the code; module tests
  `__tests__/service.spec.ts`; HTTP integration tests in `apps/backend/integration-tests/http/`.
- Email templates: `apps/backend/src/emails/`, tests in `apps/backend/src/emails/__tests__/`.
- Storefront: tests `*.test.ts(x)` beside the code; browser tests in `apps/storefront/e2e/`.
- Mailpit is read through `apps/backend/integration-tests/mailpit.ts` and
  `apps/storefront/e2e/mailpit.ts` (both added in US2).

---

## Phase 1: Setup (shared infrastructure) · PR 1

**Purpose**: the documents every phase adds to.

- [X] T001 [P] Add a "Feature 003" part to `docs/content-model.md` (an empty table with 002's columns) and a section "Orders" to the owner's guide `apps/backend/src/admin/README.md`, extended as later phases add pages (Delivery fees, Casamia settings, Casamia order, Codes and offers, Newsletter)
- [X] T002 [P] Add to `apps/backend/integration-tests/helpers.ts`: make a bag in the Egypt region and the "Casamia web" channel with the publishable key, and make test products with stock settings (tracked with none left, backorder on or off), for the story tests

---

## Phase 2: Foundational (blocking prerequisites) · PR 1

**Purpose**: the bag's money helper, Medusa's routes that would skip our checks closed, and the
private-page rule.

**⚠️ CRITICAL**: no user story work starts before this phase is done.

- [X] T003 [P] Unit test `apps/backend/src/lib/__tests__/bag-money.unit.spec.ts`: `lineTotal`, `pieces`, `bagTotal` and `vatShown(total)` = round(total × 14 / 114) with `roundFraction` from `src/lib/money.ts`; `contracts/pricing.md` examples 1, 2 and 4 (69,500 → 8,535; 85,158 → 10,458; 40,792 → 5,010); refuses negative and non-whole amounts
- [X] T004 Implement `apps/backend/src/lib/bag-money.ts` to pass T003 and add its 100% threshold to `apps/backend/jest.config.mjs` (the coupon and offer parts come with US5)
- [X] T005 [P] Integration test `apps/backend/integration-tests/http/store-closed-routes.spec.ts`: with the publishable key, `POST /store/carts/:id/line-items`, `POST` and `DELETE /store/carts/:id/promotions`, `POST /store/carts/:id/complete` and `GET /store/orders/:id` answer 404 (contracts/store-api.md "Medusa routes closed"); the admin's order routes still answer
- [X] T006 Close those routes in `apps/backend/src/api/middlewares.ts` (research R3, R7, R8, R12) to pass T005
- [X] T007 [P] Tests `apps/storefront/src/headers.test.ts` (extend): `/en` and `/ar` `/bag`, `/checkout`, `/orders/…`, `/account…` and `/newsletter/unsubscribe` answer `Cache-Control: private, no-store`, catalogue pages keep their caching; `apps/storefront/src/lib/seo.test.ts` (extend): `privatePage()` gives `robots: noindex`; `apps/storefront/src/app/sitemap.xml/route.test.ts` and `apps/storefront/src/app/[locale]/sitemap.xml/route.test.ts` (extend): none of these pages is listed (FR-045, contracts/routes.md)
- [X] T008 Add the private-pages rule to `apps/storefront/src/headers.ts` and `privatePage()` to `apps/storefront/src/lib/seo.ts` to pass T007

**Checkpoint**: money helper at 100%, Medusa's bypass routes closed, private pages never cached
or indexed.

---

## Phase 3: User Story 1 - A shopper fills the bag (Priority: P1) 🎯 MVP · PR 1

**Goal**: "Add to bag" adds, the bag page, "Bag (n)", prices only from the backend, price
changed, sold out and unavailable lines (FR-001 to FR-008).

**Independent Test**: quickstart Phase 1: add a standard choice, the custom sofa (83,658) and the
fabric swatches; change a quantity, remove a line, come back later: the same bag at the backend's
prices, and the header count matches.

### Gates

- [X] T009 [US1] ⏸ Adel: samples of the "added to bag" panel, the `/bag` page (lines with photo, options or custom measurements, quantity, line totals, pieces and the VAT line, "delivery is added at checkout", the price-changed, sold-out and no-longer-available lines, a made-to-order line's lead time, the empty bag) and "Sold out" on the product page, in both languages at 375 and 1440 px; then admin-or-code for each new text, recorded in `docs/content-model.md`

### Tests for User Story 1 ⚠️ write first

- [X] T010 [P] [US1] Integration test `apps/backend/integration-tests/http/store-bag-lines.spec.ts`: `POST /store/carts/:id/bag-lines` per contracts/store-api.md: a standard choice at Medusa's calculated price, the sale price while a sale runs; the custom sofa 242 × 100 × 85 cm at 83,658 with data-model.md `LineItem.is_custom_price` and D25 `LineItem.metadata.custom_size`; every new line keeps D25 `LineItem.metadata.price_when_added`; the same choice twice gives one line with quantity 2; the same sofa in two custom sizes gives two lines; a `unit_price` in the body is ignored (SC-003); errors `quantity` (0, 100, 1.5, a line already at 99), `not_found` (a draft product, another channel), `sold_out`, `no_rule`, `outside_limits`
- [X] T011 [P] [US1] Integration test `apps/backend/integration-tests/http/store-bag-check.spec.ts`: `POST /store/carts/:id/check` answers the `BagView`: `count` is the sum of quantities; `priceChanged.from` after the owner changes a price or a sale starts or ends; a custom line priced again from its changed rule; `size_not_allowed` when the rule is removed or its limits no longer hold the measurements; `hidden` for an unpublished product or one out of the channel; `sold_out` for a variant tracked with no stock and no backorder; `canPlace` false while any line is unavailable; `leadTimeWeeks` the product's lead time for a line that will be made to order (no stock left, or stock not tracked) and null when ready to ship; `vat` per contracts/pricing.md
- [X] T012 [P] [US1] Integration test `apps/backend/integration-tests/http/store-bag-quantity.spec.ts`: Medusa's `POST /store/carts/:id/line-items/:line_id` takes whole numbers 1–99, and 0 removes the line; 100, 1.5 and −1 answer 400 `quantity` (data-model.md `LineItem.quantity`); `DELETE` removes a line; a change to a line another tab removed answers the bag as it is (edge cases)
- [X] T013 [P] [US1] Unit test `apps/backend/src/lib/__tests__/bag-check.unit.spec.ts`: the line marks (`price_changed`, `sold_out`, `hidden`, `size_not_allowed`) from a line, its product, stock and rule; which line a new piece merges into (the same variant and the same custom size, or neither has one) (research R3, R4; data-model.md "Bag line" state transitions)
- [X] T014 [P] [US1] Unit tests `apps/storefront/src/lib/bag/schema.test.ts` (the `BagView` zod schema: a good answer parses, a wrong one is refused and logged), `apps/storefront/src/lib/bag/cookies.test.ts` (`casamia_bag` httpOnly, 30 days, `SameSite=Lax`, `Secure` on https, renewed on each change; `casamia_bag_n` readable, the count only) and `apps/storefront/src/lib/bag/backend.test.ts` (the publishable key, 2.5 s timeout, the backend's error codes passed on, a backend that is down gives "try again" and changes nothing) (research R2, contracts/routes.md "Cookies")
- [X] T015 [P] [US1] Route handler tests `apps/storefront/src/app/api/bag/route.test.ts`, `apps/storefront/src/app/api/bag/lines/route.test.ts` and `apps/storefront/src/app/api/bag/lines/[lineId]/route.test.ts`: `GET` makes a bag when there is no cookie and runs `check`; `POST` sends only `variantId`, `quantity` and `customSize`, never a price; `PATCH` with 0 removes; every change writes `casamia_bag_n`; a cookie for a completed or missing cart starts a new bag
- [X] T016 [P] [US1] Component tests `apps/storefront/src/components/bag/BagLines.test.tsx`, `BagTotals.test.tsx`, `BagCount.test.tsx`, `AddedPanel.test.tsx` and `apps/storefront/src/components/product/AddToBag.test.tsx`: lines with options or custom measurements, prices as "EGP 68,000" / "68,000 ج.م"; change a quantity and remove; the price-changed and unavailable notices, a size no longer allowed offering WhatsApp as the product page does (edge cases), checkout blocked while a line is unavailable; "made to order, ready in about N weeks" for a line with a lead time; "Bag (n)" from `casamia_bag_n`; the added panel with "View bag" and keep shopping, focus handled, no motion with reduced motion; a sold-out choice cannot be added; a custom size adds its measurements
- [X] T017 [P] [US1] Page test `apps/storefront/src/app/[locale]/bag/page.test.tsx` (lines and totals in both languages, right to left in Arabic, the empty bag with a link to `/shop`, `noindex`), `apps/storefront/src/lib/routes.test.ts` (extend: `/bag` is built) and `apps/storefront/src/lib/catalog/snapshot.test.ts` (extend: a variant's `allow_backorder` is read; tracked, none left and no backorder is sold out)
- [X] T018 [P] [US1] Playwright `apps/storefront/e2e/bag.spec.ts` (the sold-out and unpublished pieces in `e2e/sold-out.spec.ts`, its own project: it changes the catalogue in the admin): quickstart Phase 1 steps 1–5 in English and Arabic: a standard choice twice, the custom sofa (83,658), the fabric swatches; a quantity changed, 0 removes, 100 refused; after a reload the same bag and count; a sold-out one-off piece; axe on the bag page and the open "added" panel at 375, 768, 1440 and 2560 px (SC-010)

### Implementation for User Story 1

- [X] T019 [US1] Add the workflow `apps/backend/src/workflows/add-bag-line/index.ts`: a standard choice through Medusa's `addToCartWorkflow`; a custom size priced by 002's custom size price workflow and added with that `unit_price` (data-model.md `LineItem.is_custom_price`) and D25 `LineItem.metadata.custom_size`; D25 `LineItem.metadata.price_when_added` on every new line; a matching line's quantity raised instead, up to 99 (data-model.md `LineItem.quantity`) (research R3)
- [X] T020 [US1] Add the route `apps/backend/src/api/store/carts/[id]/bag-lines/route.ts` with `validators.ts` (quantity a whole number 1–99, measurements as numbers, any price field dropped), and the quantity check on Medusa's `POST /store/carts/:id/line-items/:line_id` in `apps/backend/src/api/middlewares.ts` (data-model.md `LineItem.quantity`)
- [X] T021 [US1] Implement `apps/backend/src/lib/bag-check.ts`, the workflow `apps/backend/src/workflows/bag-check/index.ts` (today's Medusa price for each line still shown, custom lines priced again from their rule, the marks; research R4 step 1), `apps/backend/src/lib/bag-view.ts` (the `BagView` of contracts/store-api.md, amounts from `src/lib/bag-money.ts`, `leadTimeWeeks` from 002's `product_detail`) and the route `apps/backend/src/api/store/carts/[id]/check/route.ts` (research R4)
- [X] T022 [P] [US1] Implement `apps/storefront/src/lib/bag/` (`schema.ts`, `cookies.ts`, `backend.ts`) and the handlers `apps/storefront/src/app/api/bag/route.ts`, `apps/storefront/src/app/api/bag/lines/route.ts` and `apps/storefront/src/app/api/bag/lines/[lineId]/route.ts` (contracts/routes.md)
- [X] T023 [US1] Implement per Adel's pick `apps/storefront/src/components/bag/` (`BagLines.tsx` with the lead time and, for a size no longer allowed, WhatsApp through `apps/storefront/src/lib/whatsapp.ts`; `BagTotals.tsx`, `AddedPanel.tsx`, `BagCount.tsx`) and the page `apps/storefront/src/app/[locale]/bag/page.tsx`; texts in `apps/storefront/src/messages/en.json` and `ar.json`
- [X] T024 [US1] Make "Add to bag" add: `apps/storefront/src/components/product/AddToBag.tsx` posts the picked choice or custom size and opens the added panel, or shows "Sold out" (`allow_backorder` read in `apps/storefront/src/lib/catalog/snapshot.ts` and `schema.ts`); the header's "Bag (n)" in `apps/storefront/src/components/layout/Header.tsx` uses `BagCount`; add `/bag` to `BUILT` in `apps/storefront/src/lib/routes.ts`
- [X] T025 [US1] Run `specs/003-cart-checkout/quickstart.md` Phase 1 by hand, with step 6's `curl` checks, and note the result in the PR

**Checkpoint**: PR 1 complete. Shoppers fill a bag that the backend prices; "Add to bag" and
"Bag (n)" are real.

---

## Phase 4: User Story 2 - A guest checks out and pays on delivery (Priority: P1) · PR 2

**Goal**: guest checkout with one mobile and an Egyptian address, the governorate's fee, VAT,
cash on delivery, exactly one order, the order page with the confirmation, and the first emails
(FR-009 to FR-018, FR-024, FR-027 and FR-028 for "Order placed"). The PR also carries US3's
delivery fees page (FR-019), the team's email address (FR-022) and the first part of the "Casamia
order" panel, which checkout needs.

**Independent Test**: quickstart Phase 2: a EGP 68,000 sofa to Alexandria (fee 1,500): total
69,500 and "Includes EGP 8,535 VAT (14%)"; placing shows the confirmation, sends the email, and
the order is in the back office with the same lines, address and amounts.

### Gates

- [X] T026 [US2] ⏸ Adel: samples of the checkout page (contact with the one mobile, the address parts, the governorate list with its fee, "Free", a governorate without a fee with WhatsApp, "online orders are not open yet", the VAT line, cash on delivery with its note, field messages, "could not be placed", "the total changed") and the order page with the confirmation, in both languages at 375 and 1440 px; then admin-or-code for each new text, recorded in `docs/content-model.md`
- [X] T027 [US3] ⏸ Adel: samples of the back office's "Delivery fees" page, the "Casamia settings" panel on the Store page and the "Casamia order" panel (address parts, language, custom sizes); record his picks in `apps/backend/src/admin/README.md`
- [X] T028 [US2] ⏸ Adel: samples of the emails "Order placed" (both languages) and "New order" (the team's, English); then admin-or-code for their texts, recorded in `docs/content-model.md`

### Set-up for this story

- [X] T029 [US2] Add Mailpit (`axllent/mailpit`, pinned by digest; SMTP :1025, API :8025) to `docker-compose.dev.yml` and as a service of the backend and e2e jobs in `.github/workflows/ci.yml`; set `SMTP_HOST`, `SMTP_PORT` and `EMAIL_FROM` in `apps/backend/.env.test` and `apps/backend/.env.example`, and `MAILPIT_URL` for the e2e job; add the readers `apps/backend/integration-tests/mailpit.ts` and `apps/storefront/e2e/mailpit.ts` (research R17)
- [X] T030 [P] [US2] Pin exactly in `apps/backend/package.json`: `nodemailer` 10.6.8, `@react-email/render` 2.3.2, and `@types/nodemailer` 8.0.2 as a dev dependency (plan.md Technical Context); built with `react`/`react-dom` 19.3.1 and `intl-messageformat` 12.2.1 instead of `@react-email/components` (research R9)
- [X] T031 [P] [US2] Create the workspace package `packages/phone` (`@casamia/phone`; package.json, tsconfig, eslint and vitest configs as `packages/design-tokens`), move `apps/storefront/src/lib/phone.ts`, `digits.ts` and `phone.test.ts` into it unchanged, with `libphonenumber-js` 1.13.18 pinned exactly in `packages/phone/package.json`, import it in the booking drawer, and run its tests in CI (research R6); the booking drawer's tests pass as before
- [X] T032 [US2] Unit test `packages/phone/src/phone.test.ts` (extend): `toE164` gives `+201012345678` for "01012345678", "1012345678", "201012345678", "00201012345678", with spaces and with Arabic digits; "+971 50 123 4567" gives `+971501234567`; "12345" is refused (FR-010, edge cases)
- [X] T033 [US2] Add `toE164` to `packages/phone/src/phone.ts` to pass T032

### Tests for User Story 2 ⚠️ write first

- [X] T034 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-delivery-fees.spec.ts`: `GET /admin/delivery-fees` gives the 27 governorates in 001's order with English and Arabic names, `fee` null; `POST` with Alexandria 1,500, Giza 0 and Luxor null makes, changes and removes one flat shipping option per zone (data-model.md D18 `ShippingOption`, price in EGP including VAT); saving again changes nothing else; a fee with piasters, below 0 or above 100,000, or an unknown code, answers 400; refused without an admin session
- [X] T035 [P] [US2] Integration test `apps/backend/integration-tests/http/store-delivery-fees.spec.ts`: `GET /store/delivery-fees` gives the 27 with `fee` or `null` (contracts/store-api.md); with an address in Alexandria, Medusa's shipping options for the cart give one option at 1,500, in Luxor none
- [X] T036 [P] [US2] Integration test `apps/backend/integration-tests/http/seed.spec.ts` (extend): the Egypt region has the manual payment provider `pp_system_default`, also on a store seeded before; a second run adds nothing (research R7)
- [X] T037 [P] [US2] Integration test `apps/backend/integration-tests/http/store-place.spec.ts`: `POST /store/carts/:id/place` per contracts/store-api.md: the orders of `contracts/pricing.md` examples 1 and 2 (exact VAT in the tax lines); the order keeps the address parts (data-model.md D17), D25 `Order.metadata.locale` and D21 `Order.metadata.page_key_hash` = the SHA-256 of the answered `pageKey`, which is stored nowhere; the payment authorized, not captured; stock reserved, a made-to-order piece accepted without stock; sent twice, and twice at once, gives one order (SC-004); a different `expected_total` gives 409 `changed` with the new `BagView`; a fee changed after it was chosen gives 409 `changed`, and a placed order keeps its fee; an unavailable line gives 409 `unavailable`; each missing or wrong field gives `details` naming it; a governorate without a fee gives `no_delivery`; the 11th order from one address in an hour gives `too_many`; amounts in the body are ignored (SC-003)
- [X] T038 [P] [US2] Integration test `apps/backend/integration-tests/http/store-order-page.spec.ts`: `GET /store/order-pages/:id/:key` gives the `OrderView` (status `placed`, `payment.toPay` the total); a key with one character changed, a made-up id and a made-up key all give the same 404 `not_found` (SC-009)
- [X] T039 [P] [US2] Unit tests `apps/backend/src/lib/__tests__/order-key.unit.spec.ts` (32 random bytes in base64url, its SHA-256, a timing-safe compare), `limits.unit.spec.ts` (a count per key and hour in the cache module; past the limit it says no) and `checkout-details.unit.spec.ts` (every rule of data-model.md "Validation rules" for the contact and the address)
- [X] T040 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-casamia-settings.spec.ts`: `GET` and `POST /admin/casamia-settings` read and write data-model.md D24 `Store.metadata.orders_email`; a wrong email gives 400; empty means `ADMIN_EMAIL`; refused without an admin session
- [X] T041 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-order-casamia.spec.ts`: `GET /admin/orders/:id/casamia` gives the address parts, the language and each custom size line's measurements and rule (contracts/admin-api.md); refused without an admin session
- [X] T042 [P] [US2] Module test `apps/backend/src/modules/smtp-email/__tests__/service.spec.ts`: sends through SMTP from `EMAIL_FROM`, HTML and text, and Mailpit holds it; a refused send throws, so Medusa marks the notification `failure`; and `apps/backend/src/config/__tests__/modules.unit.spec.ts` (extend): the provider is used when `SMTP_HOST` is set, Medusa's local provider otherwise
- [X] T043 [P] [US2] Template tests `apps/backend/src/emails/__tests__/order-placed.unit.spec.tsx` and `new-order.unit.spec.tsx`: number, lines with custom measurements, address, fee ("Free" at 0), total and "Includes EGP 8,535 VAT (14%)" (`contracts/pricing.md` example 1) and the Arabic with Western digits, cash on delivery and its note, next steps, the order page link; `dir="rtl"` in Arabic; the team's email in English with the admin link (contracts/emails.md); and `apps/backend/src/emails/__tests__/messages.unit.spec.ts`: `messages/en.json` and `ar.json` hold the same keys, none empty, and no template holds a customer-facing string of its own (constitution III)
- [X] T044 [P] [US2] Integration test `apps/backend/integration-tests/http/emails-order-placed.spec.ts`: placing an order puts in Mailpit the customer's email in the checkout's language and the team's at `Store.metadata.orders_email` (or `ADMIN_EMAIL`); the same event again sends nothing (idempotency key `order.placed:<id>`); with SMTP down the order is placed and the notification marked `failure`, and the job `resend-failed-emails` sends it once SMTP is back; failures older than 24 hours are left (FR-028, edge cases)
- [X] T045 [P] [US3] Admin tests `apps/backend/src/admin/routes/__tests__/delivery-fees.unit.spec.tsx` (27 rows, empty = no fee, 0 = Free, one save, the server's message), `apps/backend/src/admin/widgets/__tests__/casamia-settings.unit.spec.tsx` and `casamia-order.unit.spec.tsx`
- [X] T046 [P] [US2] Storefront tests `apps/storefront/src/app/api/checkout/details/route.test.ts` (contact and address to the cart, the fee set, the `BagView` back), `apps/storefront/src/app/api/checkout/place/route.test.ts` (sends `expectedTotal` and the locale only; answers the order page's address and clears both bag cookies; 409 `changed` passes the new bag on; a backend that is down gives "could not be placed" and keeps the cookies) and `apps/storefront/src/lib/bag/schema.test.ts` (extend: `OrderView`, delivery fees)
- [X] T047 [P] [US2] Component tests `apps/storefront/src/components/checkout/ContactFields.test.tsx` (one mobile, the country list with Egypt first, digits only, each message by its field in both languages), `AddressFields.test.tsx` (long names and landmarks wrap at 375 px), `GovernorateFee.test.tsx` (the 27 in the page's language; the fee once; 0 shows "Free"; no fee shows the message and WhatsApp and hides Place order; none with a fee shows "online orders are not open yet"), `CashNote.test.tsx` (the fixed note in both languages), `Place.test.tsx` (disabled while waiting, one request on a double press, the changed total shown) and `apps/storefront/src/components/order/OrderView.test.tsx`
- [X] T048 [P] [US2] Page tests `apps/storefront/src/app/[locale]/checkout/page.test.tsx` (an empty bag goes to `/bag`; `noindex`) and `apps/storefront/src/app/[locale]/orders/[id]/[key]/page.test.tsx` (`?placed=1` adds the thank-you and next steps; a wrong link shows the same not-found page; the page shows in the address bar's language)
- [X] T049 [P] [US2] Playwright `apps/storefront/e2e/checkout.spec.ts`: quickstart Phase 2 steps 2–4 and 6 in English and Arabic: the sofa to Alexandria (69,500, "Includes EGP 8,535 VAT (14%)"), Giza "Free", Luxor with WhatsApp; the field messages; a UAE mobile; Place order pressed twice gives one order; the confirmation, and the email in the checkout's language, in Mailpit within 2 minutes of placing (SC-005), whose link opens the order page; a price changed before placing; axe on checkout and the order page at 375, 768, 1440 and 2560 px

### Implementation for User Story 2

- [X] T050 [US2] Add `pp_system_default` to the Egypt region in `apps/backend/src/workflows/seed/ensure-region.ts` (data-model.md "Payment"), also on a store seeded before, as 002's VAT step does
- [X] T051 [US3] Implement the workflow `apps/backend/src/workflows/delivery-fees/index.ts` (one flat-rate `ShippingOption` per zone, manual provider, default shipping profile; data-model.md D18 `ShippingOption`) and the routes `apps/backend/src/api/admin/delivery-fees/route.ts` with `validators.ts` (whole pounds 0–100,000 or null, the 27 codes) and `apps/backend/src/api/store/delivery-fees/route.ts`
- [X] T052 [US3] Implement the page `apps/backend/src/admin/routes/delivery-fees/page.tsx` per Adel's pick
- [X] T053 [US3] Implement `apps/backend/src/api/admin/casamia-settings/route.ts` (data-model.md D24 `Store.metadata.orders_email`) and the widget `apps/backend/src/admin/widgets/casamia-settings.tsx` on the Store page, per Adel's pick
- [X] T054 [P] [US2] Implement `apps/backend/src/lib/order-key.ts`, `apps/backend/src/lib/limits.ts` and `apps/backend/src/lib/checkout-details.ts`: data-model.md D17 `Address.first_name` (the full name, 2–100), `Address.phone` (E.164 through `@casamia/phone`), `Address.province` (one of the 27 codes), `Address.city` and `Address.address_1` (1–100), `Address.metadata.building` (1–100), `Address.metadata.floor`, `Address.metadata.apartment` and `Address.metadata.landmark` (empty or up to 100), `Address.country_code` `eg`; `Cart.email` (up to 254)
- [X] T055 [US2] Implement the workflow `apps/backend/src/workflows/place-order/index.ts` and the route `apps/backend/src/api/store/carts/[id]/place/route.ts`: the bag check and the total compared, the details checked, a payment session with `pp_system_default`, Medusa's `completeCartWorkflow`, then data-model.md D21 `Order.metadata.page_key_hash` and D25 `Order.metadata.locale`; 10 orders per address an hour (research R7, R8)
- [X] T056 [US2] Implement `apps/backend/src/lib/order-view.ts` (the `OrderView`) and the route `apps/backend/src/api/store/order-pages/[id]/[key]/route.ts` (the same 404 for a wrong id or key)
- [X] T057 [US3] Implement the route `apps/backend/src/api/admin/orders/[id]/casamia/route.ts` and the widget `apps/backend/src/admin/widgets/casamia-order.tsx` on the order page, per Adel's pick
- [X] T058 [US2] Create the module `apps/backend/src/modules/smtp-email/` (a notification provider over `nodemailer`; settings `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`) and register it in `apps/backend/src/config/modules.ts` when `SMTP_HOST` is set (research R9)
- [X] T059 [US2] Implement the email parts `apps/backend/src/emails/layout.tsx`, `format.ts` (prices "EGP 68,000" / "68,000 ج.م", direction) and the texts `apps/backend/src/emails/messages/en.json` and `ar.json`, the templates `order-placed.tsx` and `new-order.tsx` per Adel's pick, the sender `apps/backend/src/lib/send-email.ts` (idempotency key `<event>:<id>`), the subscriber `apps/backend/src/subscribers/order-placed.ts` and the job `apps/backend/src/jobs/resend-failed-emails.ts` (every 10 minutes, for up to 24 hours)
- [X] T060 [P] [US2] Implement the handlers `apps/storefront/src/app/api/checkout/details/route.ts` and `apps/storefront/src/app/api/checkout/place/route.ts` (contracts/routes.md)
- [X] T061 [US2] Implement per Adel's pick `apps/storefront/src/components/checkout/` (`ContactFields.tsx` with the booking drawer's `CountryCode`, `AddressFields.tsx`, `GovernorateFee.tsx`, `CashNote.tsx`, `Place.tsx`), the page `apps/storefront/src/app/[locale]/checkout/page.tsx`, `apps/storefront/src/components/order/OrderView.tsx` and the page `apps/storefront/src/app/[locale]/orders/[id]/[key]/page.tsx`; texts in `messages/en.json` and `ar.json`; add `/checkout` and the order pages to `apps/storefront/src/lib/routes.ts`
- [X] T062 [US2] Run `specs/003-cart-checkout/quickstart.md` Phase 2 by hand (time setting the 27 fees, SC-007) and note the results in the PR

**Checkpoint**: PR 2 complete. A guest places a cash-on-delivery order; it is in the back office
with every detail, and the emails arrive.

---

## Phase 5: User Story 3 - The team receives and handles orders (Priority: P1) · PR 3

**Goal**: record the cash, mark delivered, cancel; the delivered and cancelled emails (FR-018,
FR-020, FR-021, FR-027). The fees, the team's address and the panel's first part came with PR 2.

**Independent Test**: quickstart Phase 3 step 3, and a cancel: the order shows paid and
delivered, or Cancelled with its stock back, and the customer gets the email.

### Gates

- [X] T063 [US3] ⏸ Adel: samples of the "Casamia order" panel's new parts ("to collect on delivery", "Mark delivered") and the emails "Order delivered" (with "Write a review") and "Order cancelled", both languages; then admin-or-code for their texts, recorded in `docs/content-model.md`

### Tests for User Story 3 ⚠️ write first

- [X] T064 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-mark-delivered.spec.ts`: `POST /admin/orders/:id/mark-delivered` makes one delivery of every line and marks it delivered; the `OrderView` status becomes `delivered`; a cancelled or delivered order gives 400; refused without an admin session
- [X] T065 [P] [US3] Integration test `apps/backend/integration-tests/http/admin-order-payment-cancel.spec.ts`: Medusa's "Capture payment" makes `OrderView.payment.paid` true and `toPay` 0; Medusa's cancel makes it `cancelled`, gives the reserved stock back ("Ready to ship" counts it again) and voids the authorized payment; the order stays in the Orders list and its status filter (FR-018, FR-020, FR-021)
- [X] T066 [P] [US3] Template tests `apps/backend/src/emails/__tests__/order-delivered.unit.spec.tsx` (thanks, and "Write a review" for each piece, linking to the order page) and `order-cancelled.unit.spec.tsx`, in both languages; and `apps/backend/integration-tests/http/emails-order-status.spec.ts`: marking delivered sends the delivered email once, cancelling sends the cancelled email
- [X] T067 [P] [US3] Admin test `apps/backend/src/admin/widgets/__tests__/casamia-order.unit.spec.tsx` (extend): "to collect on delivery", "Mark delivered" with a confirm, hidden once delivered or cancelled

### Implementation for User Story 3

- [X] T068 [US3] Implement the workflow `apps/backend/src/workflows/mark-delivered/index.ts` (Medusa's `createOrderFulfillmentWorkflow`, then `markOrderFulfillmentAsDeliveredWorkflow`) and the route `apps/backend/src/api/admin/orders/[id]/mark-delivered/route.ts` (research R16)
- [X] T069 [US3] Implement the templates `apps/backend/src/emails/order-delivered.tsx` and `order-cancelled.tsx` per Adel's pick, their texts in `apps/backend/src/emails/messages/`, and the subscribers `apps/backend/src/subscribers/delivery-created.ts` and `order-canceled.ts`
- [X] T070 [US3] Extend `apps/backend/src/admin/widgets/casamia-order.tsx` and `apps/backend/src/lib/order-view.ts` (statuses `delivered` and `cancelled`, paid and still to pay)

**Checkpoint**: the team handles an order from placed to delivered or cancelled.

---

## Phase 6: User Story 4 - A customer follows their order and can ask to cancel (Priority: P2) · PR 3

**Goal**: the order page's statuses, "Ask to cancel", the team's Accept and Decline, and their
emails (FR-022 to FR-027).

**Independent Test**: quickstart Phase 3 steps 1–2 and 4: open the order from its email, ask to
cancel, decline, ask again, accept: Cancelled and the email; a changed link shows nothing.

### Gates

- [X] T071 [US4] ⏸ Adel: samples of the order page's statuses (Placed; Delivered, with WhatsApp for returns; Cancelled; a request waiting or declined), "Ask to cancel" with its reason, the panel's request with Accept and Decline, and the emails "Cancellation request received", "New cancellation request" (team) and "Cancellation declined"; then admin-or-code for their texts, recorded in `docs/content-model.md`

### Tests for User Story 4 ⚠️ write first

- [X] T072 [P] [US4] Module test `apps/backend/src/modules/cancel-request/__tests__/service.spec.ts`: data-model.md D20 `cancel_request.reason` empty or up to 1,000 characters; `cancel_request.status` starts `waiting` and takes only `waiting`, `accepted` or `declined`; `cancel_request.answered_at` empty until answered
- [X] T073 [P] [US4] Integration test `apps/backend/integration-tests/http/store-cancel-request.spec.ts`: `POST /store/order-pages/:id/:key/cancel-request` makes a waiting request linked to the order and emits `casamia.cancel_request.created`; nothing is cancelled; another while one waits gives `already_waiting`; a delivered order `delivered`, a cancelled one `cancelled`; a wrong key `not_found`; a reason over 1,000 characters 400; `OrderView.cancelRequest` shows it
- [X] T074 [P] [US4] Integration test `apps/backend/integration-tests/http/admin-cancel-requests.spec.ts`: accept runs Medusa's cancel and sets the request `accepted` with `answered_at`; decline sets `declined`, the order goes on and may be asked again; only a waiting request can be answered; deleting the order removes its requests
- [X] T075 [P] [US4] Template tests `apps/backend/src/emails/__tests__/cancel-request-received.unit.spec.tsx`, `new-cancel-request.unit.spec.tsx`, `cancel-declined.unit.spec.tsx` and `order-cancelled.unit.spec.tsx` (extend: "as you asked"); and `apps/backend/integration-tests/http/emails-cancel-request.spec.ts`: the customer's and the team's emails on a request, the declined email, the cancelled email after Accept
- [X] T076 [P] [US4] Storefront tests `apps/storefront/src/components/order/OrderStatus.test.tsx`, `AskToCancel.test.tsx` (optional reason, the sent message, not offered once delivered or cancelled, WhatsApp for returns when delivered) and `apps/storefront/src/app/api/orders/[id]/[key]/cancel-request/route.test.ts`
- [X] T077 [P] [US4] Playwright `apps/storefront/e2e/order-page.spec.ts`: quickstart Phase 3 steps 1–3 in English and Arabic: open from the email's link; a changed key; ask, decline, ask, accept; another order paid and delivered; axe on the order page with the form open at 375, 768, 1440 and 2560 px

### Implementation for User Story 4

- [X] T078 [US4] Create the module `apps/backend/src/modules/cancel-request/` (`models/cancel-request.ts` with prefix `creq` and data-model.md D20 `cancel_request.reason`, `cancel_request.status`, `cancel_request.answered_at`; `service.ts`, `index.ts`), register it in `apps/backend/src/config/modules.ts`, generate its migration; the link `apps/backend/src/links/cancel-request-order.ts` (an order has many, removed with it)
- [X] T079 [US4] Implement the workflow `apps/backend/src/workflows/cancel-request/index.ts` (ask; accept runs Medusa's `cancelOrderWorkflow`; decline), the route `apps/backend/src/api/store/order-pages/[id]/[key]/cancel-request/route.ts` and the routes `apps/backend/src/api/admin/cancel-requests/[id]/accept/route.ts` and `…/decline/route.ts`, emitting `casamia.cancel_request.created` and `casamia.cancel_request.declined`; `cancelRequest` in `order-view.ts`
- [X] T080 [US4] Implement the templates `cancel-request-received.tsx`, `new-cancel-request.tsx` and `cancel-declined.tsx` per Adel's pick, their texts in `apps/backend/src/emails/messages/`, the subscriber `apps/backend/src/subscribers/cancel-request.ts`, and "as you asked" in `order-cancelled.tsx`
- [X] T081 [US4] Extend `apps/backend/src/admin/widgets/casamia-order.tsx` with the waiting request, Accept and Decline, per Adel's pick
- [X] T082 [US4] Implement `apps/storefront/src/components/order/OrderStatus.tsx`, `AskToCancel.tsx` and the handler `apps/storefront/src/app/api/orders/[id]/[key]/cancel-request/route.ts` per Adel's pick; texts
- [X] T083 [US4] Run `specs/003-cart-checkout/quickstart.md` Phase 3 by hand and note the result in the PR

**Checkpoint**: PR 3 complete. Orders are handled to the end, and customers follow them.

---

## Phase 7: User Story 5 - A shopper uses a coupon code or gets free delivery (Priority: P2) · PR 4

**Goal**: coupon codes and free-delivery offers on the "Codes and offers" page, the code field,
whole-pound discounts, the fee crossed out with "Free", and both kept on the order (FR-029 to
FR-032, FR-046 to FR-048).

**Independent Test**: quickstart Phase 4: `SHOWROOM10` on EGP 47,990 takes 4,799; an ended code is
refused and changes nothing; a "textiles from 5,000" offer makes a EGP 6,200 bag's delivery free,
and adding a sofa brings the fee back.

### Gates

- [X] T084 [US5] ⏸ Adel: samples of the back office's "Codes and offers" page (codes with uses so far and status; offers with their conditions and status; both forms), the code field in the bag and at checkout (applied, each refusal, removed), the discount line, the fee crossed out with "Free", and the code and offer on the order page, the "Casamia order" panel and the "Order placed" email; then admin-or-code for each new text, recorded in `docs/content-model.md`

### Tests for User Story 5 ⚠️ write first

- [X] T085 [P] [US5] Unit test `apps/backend/src/lib/__tests__/bag-money.unit.spec.ts` (extend): percentage round(p / 100 × pieces), fixed min(F, pieces); shares rounded down, the missing pounds to the largest fractions, ties to the larger line, never more than a line's total; `contracts/pricing.md` examples 3, 5–10 and 14
- [X] T086 [P] [US5] Unit test `apps/backend/src/lib/__tests__/delivery-offers.unit.spec.ts`: an offer fits only when every condition holds: its dates in Egypt time, its governorates (none = all), its code applied, every piece in its categories (sub-categories included) or collections, pieces − discount ≥ its minimum; several fit gives one; `contracts/pricing.md` examples 11–14
- [X] T087 [P] [US5] Integration test `apps/backend/integration-tests/http/admin-coupon-codes.spec.ts` per contracts/admin-api.md: a new code writes a Medusa promotion with data-model.md D19 `Promotion.code` (upper case, letters and digits, 3–20, unique among codes and offers), `Promotion.application_method` (items, across, percentage 1–100 or a fixed amount of at least 1 whole pound), `Promotion.is_tax_inclusive`, `Promotion.limit` (at least 1, or none), `Promotion.metadata.min_order`, and a `Campaign.ends_at` at the end of the chosen day, Egypt time; the list gives `used` and `status`; a used code changes only its end date, minimum and limit; end; delete removes its campaign; each bad value gives 400
- [X] T088 [P] [US5] Integration test `apps/backend/integration-tests/http/admin-delivery-offers.spec.ts`: a new offer writes a promotion on the delivery (data-model.md D26: target shipping methods, percentage 100, `Promotion.is_tax_inclusive`; `Campaign.starts_at` and `Campaign.ends_at`; `Promotion.metadata.offer` `{ name, min_order, province_codes, category_ids, collection_ids }`); without the owner's code it gets an internal `OFFER-` code; data-model.md D26a `Promotion.metadata.offer.name` of 1–60 characters, empty or longer refused; statuses `scheduled`, `active`, `ended`; a start after the end, or an unknown governorate, category or collection, gives 400; a deleted category is dropped from the offer; end; delete
- [X] T089 [P] [US5] Integration test `apps/backend/integration-tests/http/store-coupon.spec.ts`: `POST /store/carts/:id/coupon` gives `contracts/pricing.md` examples 3, 5, 6, 7 and 9 in the `BagView`, with whole-pound shares; `unknown`, `ended`, `used_up` and `below_minimum` (with `min_order`) leave the bag as it was; a second code replaces the first; `DELETE` removes it; after a quantity, address or delivery change the shares are still whole pounds (the rounding hook); a bag that falls below the minimum loses the code at the next check, with its reason; an offer's code whose other conditions are not met stays applied (data-model.md D27 `Cart.metadata.code`) and waives the fee once they hold
- [X] T090 [P] [US5] Integration test `apps/backend/integration-tests/http/store-delivery-offers.spec.ts`: the bag check applies and removes offers: `contracts/pricing.md` examples 11–14; a Giza-only offer and an Alexandria address; dates; an offer that stops at checkout makes placing answer 409 `changed`; several fitting offers waive the fee once
- [X] T091 [P] [US5] Integration test `apps/backend/integration-tests/http/store-place.spec.ts` (extend): the order keeps the code and its amount, or the offer and the fee it waived (`OrderView.deliveryWaived`); `Promotion.used` goes up on placing only (FR-032), so `ONCE` is then "used up"
- [X] T092 [P] [US5] Admin tests `apps/backend/src/admin/routes/__tests__/codes-and-offers.unit.spec.tsx` (both lists, both forms, refusals shown) and `apps/backend/src/admin/widgets/__tests__/casamia-order.unit.spec.tsx` (extend: the code and its amount, the offer and the waived fee); template test `order-placed.unit.spec.tsx` (extend: the code line, the fee crossed out with "Free")
- [X] T093 [P] [US5] Storefront tests `apps/storefront/src/components/bag/CouponField.test.tsx` (apply, each reason in both languages, remove), `BagTotals.test.tsx` (extend: the discount line, the fee crossed out with "Free"), `apps/storefront/src/app/api/bag/coupon/route.test.ts` and `apps/storefront/src/components/order/OrderView.test.tsx` (extend)
- [X] T094 [P] [US5] Playwright `apps/storefront/e2e/coupons.spec.ts`: quickstart Phase 4 steps 2–5 in English and Arabic; axe on the bag and checkout with a code applied and with one refused, at 375, 768, 1440 and 2560 px

### Implementation for User Story 5

- [X] T095 [US5] Extend `apps/backend/src/lib/bag-money.ts` (the discount and its sharing) and add `apps/backend/src/lib/delivery-offers.ts` with its 100% threshold in `apps/backend/jest.config.mjs`, to pass T085 and T086
- [X] T096 [US5] Implement the workflows `apps/backend/src/workflows/coupon-codes/index.ts` (make, change, end and delete a code's promotion and campaign: data-model.md D19 `Promotion.code`, `Promotion.application_method`, `Promotion.is_tax_inclusive`, `Promotion.limit`, `Promotion.metadata.min_order`, `Campaign.ends_at`) and `apps/backend/src/workflows/delivery-offers/index.ts` (data-model.md D26 `Promotion.metadata.offer` with D26a `Promotion.metadata.offer.name`, `Campaign.starts_at`, `Campaign.ends_at`, the internal code), and the routes `apps/backend/src/api/admin/coupon-codes/` and `apps/backend/src/api/admin/delivery-offers/` with their `validators.ts`; extend the whole-pounds check to them
- [X] T097 [US5] Implement the hook `apps/backend/src/workflows/hooks/round-coupon.ts` (`refreshCartItemsWorkflow.hooks.beforeRefreshingPaymentCollection`, research R12) with its 100% threshold, and the route `apps/backend/src/api/store/carts/[id]/coupon/route.ts` (the reasons first, then Medusa's promotion step, then the rounding)
- [X] T098 [US5] Add step 4 to `apps/backend/src/workflows/bag-check/index.ts`: offers applied or removed with `delivery-offers.ts` (research R19); `coupon`, `delivery.waivedBy` and `deliveryWaived` in `bag-view.ts` and `order-view.ts`; the place workflow's check covers them
- [X] T099 [US5] Implement the page `apps/backend/src/admin/routes/codes-and-offers/page.tsx` per Adel's pick; extend `casamia-order.tsx` and `apps/backend/src/emails/order-placed.tsx`
- [X] T100 [US5] Implement `apps/storefront/src/components/bag/CouponField.tsx` (in the bag and at checkout), the handler `apps/storefront/src/app/api/bag/coupon/route.ts`, and the discount and "Free" in `BagTotals.tsx` and `OrderView.tsx`, per Adel's pick; texts
- [X] T101 [US5] Run `specs/003-cart-checkout/quickstart.md` Phase 4 by hand and note the result in the PR

**Checkpoint**: PR 4 complete. Codes and offers work in the bag, at checkout and on orders.

---

## Phase 8: User Story 6 - A customer opens an account (Priority: P2) · PR 5

**Goal**: sign in with an emailed link, the account's orders (guest orders by email), saved
addresses, checkout filled in, the bag on several devices, the header's Account link (FR-006,
FR-033 to FR-035, FR-037).

**Independent Test**: quickstart Phase 5 steps 1–3: sign in with the emailed link, place an
order, sign in on another browser: the order is in the history, the address is saved and the next
checkout is filled in.

### Gates

- [X] T102 [US6] ⏸ Adel: samples of the sign-in page, the sign-in link page (signed in; expired or used), the account's orders and one order, addresses, checkout filled in with "Save for next time", the header's Account link, and the "Sign-in link" email; then admin-or-code for each new text, recorded in `docs/content-model.md`

### Tests for User Story 6 ⚠️ write first

- [X] T103 [P] [US6] Unit test `apps/backend/src/modules/email-link-auth/__tests__/provider.unit.spec.ts`: `authenticate` with `email` and `key` succeeds only with the same hash, an expiry still ahead and a key not used; the hash is cleared on use (data-model.md D25 `ProviderIdentity.provider_metadata` `{ key_hash, expires_at }`); a wrong, expired or used key is refused with one message
- [X] T104 [P] [US6] Integration test `apps/backend/integration-tests/http/store-sign-in-links.spec.ts`: `POST /store/sign-in-links` answers 202 the same for a known and an unknown email; it makes the auth identity of provider `email-link` with the email in lower case; Mailpit holds the link in the asked language, working 30 minutes; a new link replaces the last; the 6th per email or the 21st per address in an hour gives `too_many`; a `next` outside the site is dropped
- [X] T105 [P] [US6] Integration test `apps/backend/integration-tests/http/auth-email-link.spec.ts`: `POST /auth/customer/email-link` with the key gives a token; the first time, `POST /store/customers` makes the customer (data-model.md `Customer.has_account` true); the token lasts 30 days; the same key again is refused; refresh and sign-out are Medusa's
- [X] T106 [P] [US6] Integration test `apps/backend/integration-tests/http/store-customer-orders.spec.ts`: `GET /store/customers/me/orders-all` gives the account's orders and the guest orders with its email, newest first; `GET …/orders/:id` gives the `OrderView` for those and `not_found` for others; `…/cancel-request` works as the order page's; without a token 401
- [X] T107 [P] [US6] Integration test `apps/backend/integration-tests/http/store-customer-bag.spec.ts`: `GET /store/customers/me/bag` gives the newest open cart; `POST …/bag/join` moves the device's bag to an account without one, or adds its lines to the account's (the same choice adds quantities, up to 99) and drops it (research R11)
- [X] T108 [P] [US6] Integration test `apps/backend/integration-tests/http/store-customer-addresses.spec.ts`: Medusa's `/store/customers/me/addresses` keeps the D17 fields and data-model.md `CustomerAddress.metadata` (building, floor, apartment, landmark) checked as at checkout, and `CustomerAddress.is_default_shipping`; a wrong field gives 400
- [X] T109 [P] [US6] Template test `apps/backend/src/emails/__tests__/sign-in-link.unit.spec.tsx`: in both languages, the link, that it works once within 30 minutes, and "ignore this email if you didn't ask"
- [X] T110 [P] [US6] Storefront tests `apps/storefront/src/lib/account/session.test.ts` (`casamia_session` httpOnly for 30 days, `casamia_signed_in` readable, the token refreshed), the handlers `apps/storefront/src/app/api/account/sign-in-link/route.test.ts`, `sign-out/route.test.ts` and `addresses/route.test.ts`, and `apps/storefront/src/components/account/AccountLink.test.tsx`, `SignIn.test.tsx`, `OrderList.test.tsx`, `Addresses.test.tsx`
- [X] T111 [P] [US6] Page tests under `apps/storefront/src/app/[locale]/account/`: `page.test.tsx` (signed out goes to `/account/sign-in?next=…`), `sign-in/page.test.tsx`, `sign-in/link/page.test.tsx` (signs in on the server, joins the bag, goes to `next` on this site only; a bad link offers a new one), `orders/[id]/page.test.tsx`, `addresses/page.test.tsx`; and `apps/storefront/src/app/[locale]/checkout/page.test.tsx` (extend: filled in, "Save for next time")
- [X] T112 [P] [US6] Playwright `apps/storefront/e2e/account.spec.ts`: quickstart Phase 5 steps 1–3 with the link read from Mailpit and two browser contexts; axe on every account page at 375, 768, 1440 and 2560 px, in both languages

### Implementation for User Story 6

- [X] T113 [US6] Create the auth provider module `apps/backend/src/modules/email-link-auth/` (data-model.md D25 `ProviderIdentity.provider_metadata`), register it as `email-link` for customers in `apps/backend/src/config/modules.ts`, and set `jwtExpiresIn: "30d"` in `apps/backend/medusa-config.ts` (research R10)
- [X] T114 [US6] Implement the route `apps/backend/src/api/store/sign-in-links/route.ts` (the key, its hash and expiry, the limits, the event `casamia.sign_in_link`), the template `apps/backend/src/emails/sign-in-link.tsx` per Adel's pick (texts in `apps/backend/src/emails/messages/`) and the subscriber `apps/backend/src/subscribers/sign-in-link.ts`
- [X] T115 [US6] Implement under `apps/backend/src/api/store/customers/me/`: `bag/route.ts`, `bag/join/route.ts` (Medusa's `transferCartCustomerWorkflow`, or the lines added), `orders-all/route.ts`, `orders/[id]/route.ts` and `orders/[id]/cancel-request/route.ts`; the address checks on `/store/customers/me/addresses` in `apps/backend/src/api/middlewares.ts` (data-model.md D17, `CustomerAddress.metadata`, `CustomerAddress.is_default_shipping`)
- [X] T116 [US6] Implement per Adel's pick `apps/storefront/src/lib/account/` (session cookies, backend calls), the handlers under `apps/storefront/src/app/api/account/`, the pages under `apps/storefront/src/app/[locale]/account/` and `apps/storefront/src/components/account/`; the first sign-in makes the customer with Medusa's `POST /store/customers` (data-model.md `Customer.has_account` true, research R10); checkout fills in and saves addresses; the bag follows the account (research R11); the header's Account link uses `AccountLink`; add the account pages to `apps/storefront/src/lib/routes.ts`; texts
- [X] T117 [US6] Run `specs/003-cart-checkout/quickstart.md` Phase 5 steps 1–3 by hand and note the result in the PR

**Checkpoint**: customers sign in without a password and find their orders and addresses.

---

## Phase 9: User Story 7 - A signed-in customer keeps a wishlist (Priority: P3) · PR 5

**Goal**: save and remove pieces, the wishlist page at today's prices, a guest asked to sign in
first (FR-036).

**Independent Test**: quickstart Phase 5 step 4.

### Gates

- [X] T118 [US7] ⏸ Adel: samples of "Save to wishlist" on the product page (saved and not) and the account's wishlist page; then admin-or-code for each new text, recorded in `docs/content-model.md`

### Tests for User Story 7 ⚠️ write first

- [X] T119 [P] [US7] Module test `apps/backend/src/modules/wishlist/__tests__/service.spec.ts`: data-model.md D22 `wishlist_item`, one per customer and product
- [X] T120 [P] [US7] Integration test `apps/backend/integration-tests/http/store-wishlist.spec.ts`: `GET /store/customers/me/wishlist` gives today's prices (the sale price while it runs) and leaves out hidden or deleted products; `POST` twice keeps one; `DELETE` removes; without a token 401; deleting the product or the customer removes its items
- [X] T121 [P] [US7] Storefront tests `apps/storefront/src/components/product/SaveToWishlist.test.tsx`, `apps/storefront/src/components/account/Wishlist.test.tsx`, `apps/storefront/src/app/api/wishlist/route.test.ts` (a guest gets 401 with `/account/sign-in?next=…&save=…`), `apps/storefront/src/app/[locale]/account/wishlist/page.test.tsx` and `account/sign-in/link/page.test.tsx` (extend: `save` saves the piece)
- [X] T122 [P] [US7] Playwright `apps/storefront/e2e/wishlist.spec.ts`: quickstart Phase 5 step 4; axe on the wishlist page and the product page's save at 375, 768, 1440 and 2560 px, in both languages

### Implementation for User Story 7

- [X] T123 [US7] Create the module `apps/backend/src/modules/wishlist/` (`wishlist_item`, prefix `wish`, data-model.md D22), register it, generate its migration; the links `apps/backend/src/links/wishlist-customer.ts` and `wishlist-product.ts` (removed with the customer or the product)
- [X] T124 [US7] Implement `apps/backend/src/api/store/customers/me/wishlist/route.ts` and `[product_id]/route.ts`
- [X] T125 [US7] Implement per Adel's pick `apps/storefront/src/components/product/SaveToWishlist.tsx` on the product page, the handlers `apps/storefront/src/app/api/wishlist/route.ts` and `[productId]/route.ts`, `apps/storefront/src/components/account/Wishlist.tsx` and the page `apps/storefront/src/app/[locale]/account/wishlist/page.tsx`; texts
- [X] T126 [US7] Run `specs/003-cart-checkout/quickstart.md` Phase 5 step 4 by hand and note the result in the PR

**Checkpoint**: PR 5 complete. Accounts, addresses and the wishlist work.

---

## Phase 10: User Story 8 - The newsletter saves sign-ups (Priority: P3) · PR 6

**Goal**: the footer saves sign-ups once, the welcome email, unsubscribing, and the owner's list
with a download (FR-038 to FR-040).

**Independent Test**: quickstart Phase 6 step 1.

### Gates

- [X] T127 [US8] ⏸ Adel: samples of the "Welcome" email (both languages), the unsubscribe page and the back office's "Newsletter" page; then admin-or-code for each new text, recorded in `docs/content-model.md`

### Tests for User Story 8 ⚠️ write first

- [X] T128 [P] [US8] Module test `apps/backend/src/modules/newsletter/__tests__/service.spec.ts`: data-model.md D23 `newsletter_signup.email` (lower case, unique), `newsletter_signup.locale` (`en` or `ar`), `newsletter_signup.unsubscribe_key_hash`, `newsletter_signup.unsubscribed_at`
- [X] T129 [P] [US8] Integration test `apps/backend/integration-tests/http/store-newsletter.spec.ts`: a new email is saved, emits `casamia.newsletter.signed_up` and Mailpit holds the welcome in its language with the unsubscribe link; the same email again, in any case, gets the same answer, one row and no second email; after unsubscribing, signing up again subscribes it with a new welcome; not an email gives `email`; the 11th from one address in an hour gives `too_many`; `POST /store/newsletter/unsubscribe` with the right key unsubscribes, a wrong key gives `not_found`
- [X] T130 [P] [US8] Integration test `apps/backend/integration-tests/http/admin-newsletter.spec.ts`: the list in pages with language, date and unsubscribed; the CSV `email,language,date` holds only subscribed addresses; refused without an admin session
- [X] T131 [P] [US8] Tests `apps/backend/src/emails/__tests__/welcome.unit.spec.tsx`, `apps/backend/src/admin/routes/__tests__/newsletter.unit.spec.tsx`, `apps/storefront/src/components/layout/Newsletter.test.tsx` (extend: posts through `/api/newsletter`, the same thank-you, "try again" when the backend is down), `apps/storefront/src/app/api/newsletter/route.test.ts` and `apps/storefront/src/app/[locale]/newsletter/unsubscribe/page.test.tsx`
- [X] T132 [P] [US8] Playwright `apps/storefront/e2e/newsletter.spec.ts`: quickstart Phase 6 step 1 in Arabic and English; axe on the unsubscribe page

### Implementation for User Story 8

- [X] T133 [US8] Create the module `apps/backend/src/modules/newsletter/` (`newsletter_signup`, prefix `nl`, data-model.md D23 `newsletter_signup.email`, `newsletter_signup.locale`, `newsletter_signup.unsubscribe_key_hash`, `newsletter_signup.unsubscribed_at`), register it, generate its migration
- [X] T134 [US8] Implement `apps/backend/src/api/store/newsletter/route.ts` and `unsubscribe/route.ts` (10 per address an hour), `apps/backend/src/api/admin/newsletter/route.ts` and `export/route.ts`, the template `apps/backend/src/emails/welcome.tsx` per Adel's pick (texts in `apps/backend/src/emails/messages/`) and the subscriber `apps/backend/src/subscribers/newsletter-signed-up.ts`
- [X] T135 [US8] Implement the page `apps/backend/src/admin/routes/newsletter/page.tsx` per Adel's pick
- [X] T136 [US8] Make `apps/storefront/src/components/layout/Newsletter.tsx` save through `apps/storefront/src/app/api/newsletter/route.ts`; implement the page `apps/storefront/src/app/[locale]/newsletter/unsubscribe/page.tsx` per Adel's pick; texts

**Checkpoint**: the newsletter keeps its sign-ups.

---

## Phase 11: User Story 9 - A customer reviews a delivered piece (Priority: P3) · PR 6

**Goal**: "Write a review" on a delivered order's page, saved as waiting in 002's Reviews
(FR-041, FR-042).

**Independent Test**: quickstart Phase 6 step 2.

### Gates

- [X] T137 [US9] ⏸ Adel: samples of "Write a review" on a delivered order's page, the form, the thank-you and "already reviewed"; then admin-or-code for each new text, recorded in `docs/content-model.md`

### Tests for User Story 9 ⚠️ write first

- [X] T138 [P] [US9] Integration test `apps/backend/integration-tests/http/store-order-reviews.spec.ts`: `POST /store/order-pages/:id/:key/reviews` and `POST /store/customers/me/orders/:id/reviews` save a waiting review (002 `review.status`) linked to the product and the order, with data-model.md `review.display_name` (1–60), `review.body` (10–2,000) and `review.locale`; `not_delivered`, `not_in_order`, `already_reviewed`, `not_found`; `OrderView` lines show `can_write` or `written`
- [X] T139 [P] [US9] Storefront tests `apps/storefront/src/components/order/ReviewForm.test.tsx` (the lengths, the name, the thank-you, "already reviewed") and `apps/storefront/src/app/api/orders/[id]/[key]/reviews/route.test.ts`
- [X] T140 [P] [US9] Playwright `apps/storefront/e2e/order-reviews.spec.ts`: quickstart Phase 6 step 2: a delivered order, a review, approved in the admin, then on the product page; no form on an order not delivered; axe on the open form

### Implementation for User Story 9

- [X] T141 [US9] Implement `apps/backend/src/api/store/order-pages/[id]/[key]/reviews/route.ts` and `apps/backend/src/api/store/customers/me/orders/[id]/reviews/route.ts`, writing to 002's `review` module and links (data-model.md `review.display_name`, `review.body`, `review.locale`); `review` on each line in `order-view.ts`
- [X] T142 [US9] Implement `apps/storefront/src/components/order/ReviewForm.tsx` on the order page and the handler `apps/storefront/src/app/api/orders/[id]/[key]/reviews/route.ts` per Adel's pick; texts
- [X] T143 [US9] Run `specs/003-cart-checkout/quickstart.md` Phase 6 by hand and note the result in the PR

**Checkpoint**: PR 6 complete. Delivered orders bring real reviews.

---

## Phase 12: Polish & cross-cutting concerns · PR 7

- [X] T144 [P] Extend `apps/storefront/e2e/responsive.spec.ts` with every new page (bag, checkout, order, sign-in, account pages, wishlist, unsubscribe) at 375, 768, 1440 and 2560 px in both languages: no sideways scroll; very long names, streets and landmarks wrap (SC-010, edge cases)
- [X] T145 [P] Playwright `apps/storefront/e2e/keyboard-purchase.spec.ts`: a whole purchase, from a product page to the confirmation, with the keyboard alone and a visible focus mark at each step (SC-010)
- [X] T146 [P] Extend `apps/storefront/e2e/lcp.spec.ts` with `/bag` and `/checkout` (SC-011, under 2.5 s on the phone profile), measured first; and time a first purchase from a full bag on the phone profile (SC-001, under 3 minutes)
- [X] T147 Run every phase of `specs/003-cart-checkout/quickstart.md` on a fresh clone and fix the guide where it is wrong
- [X] T148 [P] Deploy files: the SMTP settings in `deploy/.env.example` and `deploy/tests/env.test.ts`; Mailpit in `deploy/tests/compose.test.yml` for the stack tests; `deploy/tests/post-deploy.test.ts` extended with `/en/bag` (an empty bag says so) and `/en/checkout`; `deploy/README.md` (migrations, delivery fees, the SMTP settings)
- [ ] T149 ⏸ Adel: a Resend account and its SMTP key (research R9), put in the server's `deploy/.env` (Adel, 24 Dec 2026: later, with the domain; until then staging writes emails to its log)
- [X] T150 [P] Check SC-001 to SC-012 with their evidence (SC-005: the email times of the browser tests, and on staging the order emails' send times in Resend) in `specs/003-cart-checkout/checklists/success-criteria.md`
- [X] T151 [P] Bring `docs/decisions.md`, `docs/tech-spec.md`, `docs/content-model.md` and `apps/backend/src/admin/README.md` up to date with what was built
- [X] T152 ⏸ Adel: when he says so, update staging (migrations, the delivery fees, the team's email), run the post-deploy check (`deploy/tests/post-deploy.test.ts`), and ask for his final review on his phone and 2560 px screen in both languages (SC-012) Reviewed by Adel (25 Dec 2026).

---

## Dependencies & execution order

### Phase dependencies

- Setup and Foundational (PR 1) come first: nothing starts before the money helper and the
  closed routes.
- US1 (PR 1) before every other story: every order starts in the bag.
- US2, with US3's delivery fees, settings and the panel's first part (PR 2), before US3, US4,
  US5, US6 and US9: they need placed orders.
- US3 then US4 (PR 3): asking to cancel needs Medusa's cancel and the statuses.
- US5 (PR 4) needs checkout's fees and placing.
- US6 then US7 (PR 5): the wishlist needs signing in.
- US8 (PR 6) needs only the emails of PR 2; US9 (PR 6) needs delivered orders (PR 3).
- One PR at a time, in plan.md's order. Polish closes PR 7.

### Inside each story

Gates (⏸) → tests (failing) → models and migrations → lib and workflows → routes → admin pages
and panels → emails → storefront → quickstart by hand.

### Parallel opportunities

Tasks marked [P] in one story touch different files: a story's tests can be written together,
and backend routes beside storefront components once the models exist.

## Parallel example: User Story 1

```text
After the gate T009, write the tests together:
  T010 T011 T012 T013 (backend)
  T014 T015 T016 T017 (storefront) · T018 (browser)
Then: T019 → T020 → T021, with T022 beside them, then T023 → T024
```

## Parallel example: User Story 2

```text
After the gates T026–T028 and the set-up T029–T033, write the tests together:
  T034 … T049
Then: T050 ∥ T051 ∥ T054 ∥ T058
  → T055 → T056 → T059, with T052 T053 T057 and T060 beside them
  → T061
```

## Parallel example: User Story 5

```text
After the gate T084, write the tests together: T085 … T094
Then: T095 → T096 ∥ T097 → T098 → T099 ∥ T100
```

## Implementation strategy

### MVP first

PR 1 (US1) is the bag on its own. PRs 1–3 (US1 to US4) are the shop's MVP: shoppers buy with
cash on delivery, and the team handles the orders. Nothing launches before features 004 (paying
online) and 006 (launch).

### Incremental delivery

One PR per delivery phase, each reviewed and merged by Adel before the next starts. Each leaves
the review site on :3200 working. Staging is updated only when Adel says so (PR 7).

## Notes

- Data structures are as approved in `data-model.md` (D17–D26, D26a). Any change goes back to Adel
  before a migration.
- Never work out an amount in the storefront (constitution I): it shows the backend's `BagView`
  and `OrderView`.
- Checkout lists all 27 governorates; one without a fee shows WhatsApp (FR-009 and FR-011,
  aligned by `/speckit-analyze` on 20 Dec 2026).
- Keep `docs/content-model.md` current in every PR.
