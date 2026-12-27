# Contract: the backend's store routes (feature 005)

Changes to `specs/003-cart-checkout/contracts/store-api.md` and 004's, which stay in force: the same
callers (the storefront's server only), timeout, `{ code, message }` errors and zod checks.

## Orders

The order view (003, 004; both the order page's link and the account) gains:

```ts
steps: { key: "placed" | "in_production" | "ready" | "delivery" | "delivered" | "cancelled"
         state: "done" | "now" | "next"; on: string | null }[]     // phase 2; "quality_check" shows as in_production
delivery: { day: string; from: string | null; to: string | null
            courier: { name: string | null; link: string | null } | null } | null   // phase 3; until it ends
together: { weeks: number | null } | null  // pieces from stock and made to order in one order (FR-011);
                                       // weeks null unless every piece made to order has a lead time
returns: { offer: { until: string; faultyUntil: string
                    lines: { lineId: string; quantityLeft: number
                             reasons: ("changed_mind" | "faulty" | "wrong_piece")[] }[]
                    tripFee: number } | null                       // null: over, or nothing left
           requests: { id, status, items, backBy, tripFee, offered, amount, sentBack, onItsWay, answer,
                       askedAt }[] }   // phase 6
```

Until it is delivered, the step "delivery" with the day in `on` stands in place of "delivered" once a day
is set.

Never in it: the team's note, who moved it, quality check, the due day. Each line gains `madeToOrder`.

`BagView` (003) gains `together: { weeks: number | null } | null`, by the same rule, and each line
`madeToOrder: boolean` (phase 2), which also says what can be returned (phase 6). Placing an order writes
D39's fields and the order's progress row.

Each of the order's lines gains its `id` (phase 6), which a return names. `amount` is what a return came
to once it is settled, `sentBack` how much of it goes back: the rest was taken off what was still to pay.
`onItsWay` is how much of that is not sent yet; the page says "Done" only once it is 0.

### `POST /store/order-pages/:id/:key/returns`, `POST /store/customers/me/orders/:id/returns` (phase 6)

Body: `{ items: { lineId, quantity, reason }[], explanation?, backBy, expectedRefund }`. Answer: the
order view (201). Errors: `not_returnable` (409: over, not delivered, already asked for, or made to
order with a change of mind), `refund_changed` (409, with the new amount: the page shows it and asks
again), `invalid` (400).

`…/returns/quote` (`POST`, the same body without `expectedRefund`): `{ pieces, tripFee, delivery, offered
}`, what the page shows before sending. The page never works it out itself (constitution I).

## Consultations (phase 4)

- `GET /store/consultations/times`: `{ days: { day, times: { time, full }[] }[] }`, the next 14 days from
  tomorrow. It says only whether a time is full, never how many are booked.
- `POST /store/consultations`: `{ place, plan, day, time, name, mobile, email?, note?, locale }` → 201
  `{ id }`. Errors: `full` (409, with fresh `days`), `not_offered` (400: a day or time not on the list),
  `invalid` (400), `too_many` (429, 10 an hour from one address). The storefront passes the visitor's
  address as it does for the newsletter, and gives this call 10 seconds, so one that is kept slowly is not
  said to have failed. A wrong mobile or email is `invalid`: the drawer checks both first. So is a name with
  nothing visible in it, and a control character anywhere but for new lines and tabs in the note.

## Homepage content (phase 5)

- `GET /store/site-content`: `{ site: SiteContent, home: HomeContent }`, the storefront's own shapes, a part never
  saved with its starting words. No versions or names of people. The homepage's reviews stay 002's:
  `home` comes without them.

## Product pages (phase 6)

Whether a piece can be returned comes from what the catalogue already carries (`sold_as` and the stock), by
the rule the bag uses for `madeToOrder`, so no route changes.
