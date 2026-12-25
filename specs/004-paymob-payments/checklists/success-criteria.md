# Success criteria: feature 004 (T114)

**Checked**: 26 Dec 2026, on the branch `004-phase-5-polish` and its CI, before staging.
**Feature**: [spec.md](../spec.md), "Measurable Outcomes".

Each criterion with what shows it. Paths are from the repository root; "browser test" means a
Playwright spec in `apps/storefront/e2e/`, which CI runs in both languages. Payments are made on the
Paymob stand-in (`tools/paymob-stand-in`), which signs its notices as Paymob does. What needs
Paymob's own test mode waits for Adel's test keys on staging (T117, T118).

## Measured and tested

- [x] **SC-002** (every order marked paid online has Paymob's confirmation behind it; a forged,
  repeated or mismatched one changes nothing):
  - `hooks-paymob.spec.ts`: a wrong or missing signature is refused (401) and logged; another
    amount, order, currency, or pounds for piasters pays nothing; a notice for a payment the shop
    did not start does nothing. A customer's own payment, sent again changed where Paymob's
    signature does not show it (its number, its reference), is neither counted again nor refunded.
  - `store-cart-payment.spec.ts` and `store-payment-requests.spec.ts`: Paymob's answer to the shop's
    own question goes through the same checks. The return page only asks; nothing in its address is
    read (`apps/storefront/src/app/api/checkout/payment/route.ts` and its test).
  - Browser: `pay-online.spec.ts`, "the same notice again, forged or for another amount, changes
    nothing". After any deploy: `deploy/tests/post-deploy.test.ts`, "refuses a notice of a payment".
- [x] **SC-003** (paying, pressing or being told twice never makes a second order, payment or email):
  - `hooks-paymob.spec.ts`, "sent three times: one order, one payment, one email of each" and "a
    second payment on the same attempt (two tabs)".
  - `admin-payment-requests.spec.ts`, "twice at once leaves one waiting"; `admin-refunds.spec.ts`,
    "goes back once when Refund is pressed twice" and "is made once when Try again is pressed twice
    at once"; `admin-cancel-paid.spec.ts`, "a second cancel, pressed at once or later".
  - Browser: `pay-online.spec.ts`, "pressed twice and paid in two tabs: one order".
- [x] **SC-004** (paid minus refunds plus still to pay, less owed back or on its way, equals what the
  order costs, to the pound): `apps/backend/src/lib/__tests__/order-money.unit.spec.ts` checks the sum
  on each of the 20 examples of `contracts/money.md` and its edges. The same amounts come through
  the real routes in `admin-order-payments.spec.ts`, `admin-payment-requests.spec.ts`,
  `admin-refunds.spec.ts`, `admin-cancel-paid.spec.ts` and `store-order-page.spec.ts`. Money code is
  held at 100% coverage in CI.
- [x] **SC-005** (a payment asked for in under 1 minute from opening the order, its email within 2):
  `lcp.spec.ts`, "asks for a payment": from signing in to the admin to the request made, with the
  amount changed and typed at four digits a second, about 7 s in each language (26 Dec 2026, on a
  laptop). The test fails at 1 minute, or when the email takes more than 2 minutes to reach
  Mailpit. On staging and the live shop the email's time is Resend's (T149 of feature 003, waiting
  for the domain).
- [x] **SC-007** (a refund shows on the order within 5 minutes of Paymob confirming it):
  `lcp.spec.ts`, "a refund shows on the order": 0.5 s from Paymob's notice to the customer's page.
  Should the notice be lost, the shop asks Paymob itself every 5 minutes about refunds made more than
  2 minutes ago (`admin-refunds.spec.ts`, "a lost notice: the job asks, after 2 minutes"). That
  needs Paymob's answer to list the refunds made on a payment, which T117 checks. If it does not, a
  refund whose notice was lost shows as "On its way" for an hour, then as sent, or as failed with a
  note to look in Paymob's dashboard.

## Waiting for staging and Adel

- [ ] **SC-001** (from "Place order and pay" to a paid order in under 2 minutes on a phone, in
  Paymob's test mode):
  - Tested on the stand-in: `lcp.spec.ts`, on Lighthouse's phone (4x slower processor, 150 ms
    latency, 1.6 Mbit/s): 3.4 s in each language, without the time to type a card. The test fails at
    2 minutes.
  - Waits for Paymob's own page with a test card (T118).
- [ ] **SC-006** (the order page alone says what was paid, how, and what is left, in either language):
  - Tested: `pay-online.spec.ts`, `order-payments.spec.ts`, `pay-request.spec.ts` and
    `refunds.spec.ts` read those lines in both languages, and check with axe that the page passes and
    fits at 375, 768, 1440 and 2560 px. `keyboard-purchase.spec.ts` buys and pays online, and pays a
    request, with the keyboard alone.
  - Waits for Adel's review on their phone and their 2560 px screen (T119).
