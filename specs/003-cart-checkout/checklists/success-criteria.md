# Success criteria: feature 003 (T150)

**Checked**: 24 Dec 2026, on the branch `003-phase-7-polish` and its CI, before staging.
**Feature**: [spec.md](../spec.md), "Measurable Outcomes".

Each criterion with what shows it. Paths are from the repository root; "browser test" means a
Playwright spec in `apps/storefront/e2e/`, which CI runs in both languages. The two left open wait
for staging and Adel (T152).

## Measured and tested

- [x] **SC-001** (a first purchase from a full bag in under 3 minutes on a mid-range phone):
  `lcp.spec.ts`, "a first purchase", on Lighthouse's phone (4x slower processor, 150 ms latency,
  1.6 Mbit/s) typing at about four letters a second: bag → checkout → fields → Alexandria → the
  confirmation in about 30 s in each language (24 Dec 2026, on a slow laptop). The test fails at 3
  minutes.
- [x] **SC-002** (every amount exact, the same everywhere): the pricing examples are unit tests in
  `apps/backend/src/lib/__tests__/bag-money.unit.spec.ts` (69,500 and "Includes EGP 8,535";
  83,658; 4,799 off, 43,191; 40,792; 10,879 off, 99,413 and 12,209; 6,200 and 761), and HTTP tests
  through the bag, checkout and placing (`store-place.spec.ts`, `store-coupon.spec.ts`,
  `store-delivery-offers.spec.ts`, `store-custom-size-prices.spec.ts`). The same amounts on the
  confirmation, the order page, the email and the panel: `store-order-page.spec.ts`,
  `emails-order-placed.spec.ts`, `admin-order-casamia.spec.ts`, and the browser tests
  `checkout.spec.ts` (69,500 and 8,535 in the summary, the email and the admin), `bag.spec.ts`
  (83,658) and `coupons.spec.ts`. Money code is held at 100% coverage in CI.
- [x] **SC-003** (a price, coupon or fee from the browser is ignored): `store-bag-lines.spec.ts`,
  "ignores a price, a discount or a total in the body" and "never takes the price from the body";
  `store-place.spec.ts`, "ignores amounts in the body". Medusa's own add route answers 404
  (`curl`, quickstart Phase 1 step 6, also on a fresh clone, 24 Dec 2026).
- [x] **SC-004** (placing twice makes one order): `store-place.spec.ts`, "sent twice, answers the
  same order and its key" and "sent twice at once, makes one order"; `checkout.spec.ts` double
  clicks "Place order" and finds one order in the admin; `Place.test.tsx` sends one request on a
  double press.
- [ ] **SC-005** (95% of confirmation emails within 2 minutes; failed ones sent later):
  - Tested: `checkout.spec.ts` fails if the confirmation reaches Mailpit more than 2 minutes after
    placing; `order-page.spec.ts` waits at most 2 minutes for each status email. A failed email is
    sent again every 10 minutes for 24 hours (`apps/backend/src/jobs/resend-failed-emails.ts`;
    tested in `emails-order-placed.spec.ts`, `emails-order-status.spec.ts` and
    `emails-cancel-request.spec.ts`); by hand with Mailpit stopped, both emails arrived on the next tick
    (PR #30, quickstart Phase 2 step 7).
  - Measured on a fresh clone (24 Dec 2026): all 14 orders its browser tests placed got their confirmation in
    Mailpit 0.3 to 0.6 s after placing (median 0.4 s), in both languages; none near 2 minutes.
  - Waits for Resend (T149), which Adel sets up with the domain (24 Dec 2026): the order emails'
    send times in Resend. Until then staging writes its emails to the backend's log.
- [x] **SC-006** (a new order in the back office within 1 minute, with every detail): the order is
  in the admin's list as soon as it is placed (`checkout.spec.ts` reads it through the admin API
  straight after); the "Casamia order" panel's details (building, floor, apartment, landmark,
  language, custom measurements, code, fee): `admin-order-casamia.spec.ts`.
- [x] **SC-007** (all 27 delivery fees in under 10 minutes): typed one after another on the
  "Delivery fees" page and saved once: 20 s at one key every 0.15 s (PR #30, quickstart Phase 2
  step 1). A person is slower, but far inside 10 minutes.
- [x] **SC-008** (every missing or wrong field caught before placing, with its message, in both
  languages): `apps/storefront/src/lib/checkout/details.test.ts` (every required part, lengths,
  email), `ContactFields.test.tsx`, `AddressFields.test.tsx`, and `checkout.spec.ts` (an empty
  street, a mobile "12345" and an email without "@", each with its message, in both languages;
  nothing placed). The backend checks them again (`store-place.spec.ts`).
- [x] **SC-009** (a made-up or changed order link shows no order): `store-order-page.spec.ts`,
  "answers the same 404 for a key with one character changed, a made-up id or key";
  `order-page.spec.ts`; `GET /store/orders/:id` answers 404 (`curl`, quickstart Phase 3 step 4,
  also on a fresh clone).
- [x] **SC-010** (no sideways scroll at 375, 768, 1440 and 2560 px in both languages; axe finds no
  serious or critical issue; the keyboard alone completes a purchase with a visible focus mark):
  `responsive.spec.ts` (the bag, sign-in and unsubscribe pages, with every earlier page); each
  feature 003 browser test checks its pages and open panels with axe at the four widths
  (`bag.spec.ts`, `checkout.spec.ts`, `order-page.spec.ts`, `coupons.spec.ts`, `account.spec.ts`,
  `wishlist.spec.ts`, `newsletter.spec.ts`, `order-reviews.spec.ts`); long names, streets and
  landmarks wrap at every width (`checkout.spec.ts`); `keyboard-purchase.spec.ts` buys a sofa
  with the keyboard alone and checks a focus mark at every stop, in both languages.
- [x] **SC-011** (the bag and checkout show their content within 2.5 s on a mid-range phone over
  4G): `lcp.spec.ts`, on the same phone with an empty cache and only the bag's cookie: the largest
  paint is in the page's main part at about 0.9 s on both pages in both languages (measured 24 Dec
  2026 before the test was written).

## Waiting for staging and Adel (T152)

- [ ] **SC-012** (Adel approves the pages from samples, then on the built site on his phone and
  his 2560 px screen): approved from samples: the bag (20 Dec 2026,
  https://claude.ai/artifact/WV4DriRRYD7e4bn5gTs54X), checkout and the order page (22 Dec,
  https://claude.ai/artifact/FdWrUhtRwVCRyhQMF9N8kQ), following an order (22 Dec,
  https://claude.ai/artifact/85zeYSqt42d8y4e9mbKsUb), codes and offers (23 Dec,
  https://claude.ai/artifact/BeY8JNRnc73W8rxL6HYN2V), accounts and the wishlist (23 Dec,
  https://claude.ai/artifact/PyyWG3FbfJsxoH8JMyjjr6), the newsletter and reviews (24 Dec,
  https://claude.ai/artifact/EYnqKXwd3VVxpxDrA98ZaQ). The review of the built site on staging
  waits for Adel to say when staging is updated.
