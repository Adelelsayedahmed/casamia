# Contract: the backend's store routes (feature 004)

Changes to `specs/003-cart-checkout/contracts/store-api.md`, which stays in force: the same callers
(the storefront's server only), timeout, `{ code, message }` errors and zod checks. Amounts are
whole pounds. "Phase" is the plan's phase.

## Medusa routes closed (404, `src/api/middlewares.ts`)

| Route                                                                                                                                                         | Why                                                                                                               | Phase |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----- |
| `POST /store/payment-collections`, `POST /store/payment-collections/:id/payment-sessions`, `POST /store/payment-collections/:id/payment-sessions/:session_id` | Payments are started only by `place` and `pay` below, after their checks (research R4, R9)                        | 1     |
| `POST /hooks/payment/pp_paymob_paymob`                                                                                                                        | Left to Medusa but does nothing (`not_supported`); Paymob's notices go to `/hooks/paymob` (`contracts/paymob.md`) | 1     |

## The bag while a payment is open (D33)

- `BagView` (003) gains `payment: { open: boolean; until: string | null; paymobUrl: string | null; ways: ("card" | "apple_pay" | "wallet" | "valu" | "souhoola" | "seven")[] }`. `ways` lists the ways to pay online switched on (`PAYMOB_INTEGRATION_IDS`), in that order, whether or not a payment is open; none when paying online is off, and checkout then offers cash on delivery alone. While open, `until` is set; `paymobUrl` is Paymob's page while it can still be paid, `null` once `until` has passed and until the inquiry job ends the hold (the bag stays locked).
  `paymobUrl` is the address of the open Paymob page ("Return to payment"), null once it ended.
- `BagView` (003) also gains `name: string | null` and `mobile: string | null` (E.164): the name and
  mobile checkout saved on the bag, beside 003's `email` and `address`, so a guest finds every
  detail again on any return to checkout, after a payment that didn't go through too (FR-005).
  Nothing new is stored: they are the bag's address's name and phone.
- While a payment is open, every route that changes the bag (`bag-lines`, the quantity and remove
  routes, `coupon`, `POST /store/carts/:id` details, the shipping method) answers `payment_open`
  (409) with the `BagView`, and changes nothing.

### `POST /store/carts/:id/payment/release` (phase 1)

Ends the open payment at the shopper's choice ("Pay on delivery instead", "Change the bag"). The
backend asks Paymob first (`contracts/paymob.md`, Inquiry): a payment already made is handled as its
notice and answers `{ state: "placed", orderId, number, pageKey }` as below; otherwise the hold ends (its
reservations and code use given back) and it answers the `BagView` (200). With no payment open, it
answers the `BagView`.

## Checkout

### `POST /store/carts/:id/place` (changed, phase 1)

Body: `{ expected_total, locale, payment: "cash_on_delivery" | "online" }` (`payment` missing means
cash on delivery, so 003's storefront keeps working during the deploy).

- `cash_on_delivery`: as 003.
- `online`: the same checks as 003, then the hold (D33) and a Paymob attempt (research R2, R4).
  Answer: `{ paymobUrl, until }` (201). The browser goes to `paymobUrl`.
  - Sent again while the payment is open: the same `{ paymobUrl, until }`, no second attempt
    (FR-006).
  - Paymob down or answering an error: `online_unavailable` (503); the hold is not made, nothing
    changes (spec, Edge cases).
  - Without Paymob's settings (`PAYMOB_SECRET_KEY` empty): `online_unavailable`.
- Both answer 003's errors (`changed`, `unavailable`, `details`, `no_delivery`, `too_many`), and
  `payment_open` when a payment is open and cash on delivery was asked: the shopper first lets go of
  it (`payment/release`).

### `GET /store/carts/:id/payment` (phase 1)

For the return page (research R6). Answer one of:

- `{ state: "placed", orderId, number, pageKey }`: the order was placed, paid;
- `{ state: "pending", until }`: no answer from Paymob yet. Asked 20 seconds or more after the
  attempt started, or on one just declined whose page is still open (Paymob lets the shopper try
  again there), the backend asks Paymob itself first (`contracts/paymob.md`, Inquiry);
- `{ state: "failed" }`: declined, failed or abandoned; the bag is open again;
- `{ state: "none" }`: no online payment on this bag.
  Limited to 240 an hour per bag. The cart must be the caller's (its id is in the storefront's cookie).

## Orders

### `GET /store/order-pages/:id/:key` (changed)

`OrderView.payment` (003: `{ method: "cash_on_delivery"; paid; toPay }`) becomes:

```ts
type OrderPayment = {
  method: "cash_on_delivery" | "online"; // how it was ordered
  payments: {
    way: "online" | "cash_showroom" | "card_machine" | "cash_on_delivery" | "bank_transfer";
    online: {
      method: "card" | "apple_pay" | "wallet" | "valu" | "souhoola" | "seven";
      cardLast4: string | null;
    } | null; // only for way "online"
    amount: number;
    paidOn: string; // date, Egypt time
    removed: boolean; // removed by the team (shown struck
    // through, adds nothing)
  }[]; // oldest first
  refunds: {
    way: "paymob" | "bank_transfer";
    online: { method: string; cardLast4: string | null } | null; // what it goes back to; null for
    // a bank transfer
    amount: number;
    status: "to_send" | "pending" | "sent"; // "failed" shows as "pending" to the
    // customer: the team is on it
    at: string; // when it was sent, or made
  }[]; // oldest first
  request: { id: string; key: string; amount: number; until: string } | null;
  // the waiting request, with its link's id and
  // key; null once paid or ended (phase 3)
  paid: number; // in all; what went back of it is in `refunded`
  refunded: number;
  stillToPay: number; // contracts/money.md
  kept: number | null; // a cancelled order's amount kept
};
```

Phases: `method`, `payments` (online), `paid` and `stillToPay` in phase 1; recorded and removed
payments in phase 2; `request` in phase 3; `refunds`, `refunded` and `kept` in phase 4. The
account's order (003, `GET /store/customers/me/orders/:id`) answers the same.

## Payment requests (phase 3)

### `GET /store/payment-requests/:id/:key`

Answer: `{ orderNumber, orderPage: { id, key }, name, amount, rest, until, locale,
status: "waiting" | "paid" | "ended" | "replaced", ways }`. `orderPage` is the order's own page
("View your order"), whose link the request's email holds too (FR-022); `name` the customer's first
name; `rest` what is left for delivery once it is paid; `until` the last day the link works, in
Egypt (YYYY-MM-DD); `ways` as the bag's, none while paying online is off. Never what was ordered. A
wrong id or key gives `not_found` (404), the same for both. An open attempt's address is not here:
`…/pay` answers the same one while it is open.

### `POST /store/payment-requests/:id/:key/pay`

Starts a Paymob attempt for the request's amount on the request's own collection (research R2, R9)
and answers `{ paymobUrl, until }` (201); while one is open, the same one. Once its page has closed,
Paymob is asked first whether it was paid, so a customer never pays twice. Errors: `not_found`;
`ended` (409) for a request paid, ended or replaced, or on a cancelled order, with the GET's answer;
`online_unavailable` (503); `too_many` (429, 10 an hour per request).

### `GET /store/payment-requests/:id/:key/payment`

For the request's return page: `{ state: "paid" | "pending" | "failed" | "none" }`, as
`GET /store/carts/:id/payment` (the same checks with Paymob). 240 an hour per request.
