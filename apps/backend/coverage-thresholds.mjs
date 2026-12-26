// The backend's coverage limits (constitution V): 99% overall, and money code held to 100%. A file
// or folder listed here leaves the overall group and is checked on its own. Jest checks them on a
// whole run (jest.config.mjs); on CI the tests run in parts, and scripts/backend-coverage.mjs
// checks them on the parts' coverage joined.

/** @typedef {{ lines: number, branches: number, functions: number, statements: number }} Limits */

/** @type {{ global: Limits, [path: string]: Limits }} */
export const coverageThreshold = {
  global: { lines: 99, branches: 99, functions: 99, statements: 99 },
  "./src/lib/money.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/bag-money.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  // The order's totals on its page, and the panel's money.
  "./src/lib/order-view.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/casamia-panel.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  // Codes and free-delivery offers: when a code is refused, when delivery is free, and the days
  // their dates start and end.
  "./src/lib/bag-codes.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/coupons.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/delivery-offers.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/egypt-days.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  // Which codes and offers a bag holds, with their uses, and the bag's amounts as the shopper sees
  // them (review of PR #34, finding 12).
  "./src/lib/codes-and-offers.ts": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  "./src/lib/bag-view.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  // Feature 004: the order's money (paid, refunded, still to pay, owed back, kept, refunds), the
  // Paymob payment provider, its HMAC check and client, the notice route and the confirming
  // workflow (constitution V).
  "./src/lib/order-money.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/order-payments.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  // Refunds and cancelling a paid order: what goes back, once, and what is kept.
  "./src/lib/order-refunds.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/cancel-order.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/workflows/refund/": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/workflows/cancel-paid-order/": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  // The payments the team records, and one removed by mistake.
  "./src/workflows/record-payment/": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  "./src/workflows/remove-payment/": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  // The payments the team asks for: their link, their end and what is offered.
  "./src/workflows/request-payment/": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  "./src/lib/payment-requests.ts": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  "./src/lib/ask-settings.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/modules/paymob/": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/workflows/bag-check/": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/modules/custom-size/pricing.ts": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  "./src/modules/custom-size/standard-sizes.ts": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  "./src/workflows/custom-size-price/": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  "./src/workflows/percent-off/": { lines: 100, branches: 100, functions: 100, statements: 100 },
  // The coupon's discount, rounded to the pound on each line (research R12).
  "./src/workflows/hooks/round-coupon.ts": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  // Feature 005: who may do what in the back office, and the check on every request that holds
  // each role to it.
  "./src/lib/access.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/api/checks/staff.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  // An order's stages: its moves, what each person sees of them, the due day and when it is late.
  "./src/lib/order-stages.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  // The deliveries, with the cash the driver collects.
  "./src/lib/deliveries.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  // Returns: what can come back and until when, what is offered for it, and each step up to the refund.
  "./src/lib/return-rules.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/order-returns.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/returns.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/workflows/return-request/": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  // The owner's reports: which orders a period's figures count, and the figures.
  "./src/lib/reports.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/report-orders.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
};
