# Contract: the back office (feature 004)

Changes to `specs/003-cart-checkout/contracts/admin-api.md`, which stays in force. Every route is
under `/admin`, needs a signed-in team member (until staff roles, feature 005, the owner's account)
and answers `{ code, message }` errors. Amounts are whole pounds. Every money route runs under the
order's lock (003), so two team members pressing at once never record twice.

## Medusa's own money buttons, closed (403 `use_casamia_panel`, "Use the Casamia order panel")

| Route | Why | Phase |
|---|---|---|
| `POST /admin/payments/:id/capture` | Payments are recorded on the panel (D30); a capture there would skip its way and date | 2 |
| `POST /admin/payments/:id/refund` | Refunds go through the panel (D32), with their way and reason | 4 |
| `POST /admin/payment-collections`, `POST /admin/payment-collections/:id/mark-as-paid` | The same as capture | 2 |
| `POST /admin/orders/:id/cancel` (Medusa's own) | Once money was paid: Medusa's cancel refunds every payment in full by itself (FR-021); the panel's "Cancel order" (`cancel-paid`, below) asks first. With nothing paid it stays open, as in 003 | 4 |

## The "Casamia order" panel (003) gains a "Payments" part

`GET /admin/orders/:id/casamia` (003) gains `money`:

```ts
type PanelMoney = {
  method: "cash_on_delivery" | "online"
  payments: { id: string                                // the payment collection
              way: "online" | "cash_showroom" | "card_machine" | "cash_on_delivery" | "bank_transfer"
              online: { method: string; cardLast4: string | null; reference: number } | null
              amount: number; paidOn: string; note: string | null
              recordedBy: string | null                 // the team member's email
              removed: { by: string | null; at: string } | null
              requestedOn: string | null                // when it was asked for, if paid through or recorded on a request
              refundableOnline: number }[]              // what can still go back through Paymob (phase 4)
  request: { id: string; amount: number; until: string; status: "waiting" | "paid" | "ended" | "replaced"
             askedAt: string; askedBy: string | null
             link: string; whatsapp: string } | null    // the latest request (phase 3)
  offer: { amount: number; sharePercent: number; linkDays: number } | null
                                                        // what "Request payment" fills in; null: nothing to ask for
  refunds: { id: string; way: "paymob" | "bank_transfer"; reason: "cancelled" | "overpaid" | "given_back"
             amount: number; status: "to_send" | "pending" | "sent" | "failed"; failure: string | null
             at: string; by: string | null }[]          // phase 4
  paid: number; refunded: number; costs: number; stillToPay: number; owedBack: number
  kept: number | null
  can: { record: boolean                                // phase 2; request in 3, refund and cancel in 4
         request: boolean; refund: boolean; cancel: boolean }
}
```

`whatsapp` is `https://wa.me/{mobile digits}?text={message}` (research R9), the message in the
order's language (Adel's pick B, 25 Dec 2026; `whatsapp` in `emails/messages/*.json`): who writes,
what the payment is for, the amount and the rest, the link, and until when it works.

### `POST /admin/orders/:id/payments` (phase 2): record a payment

Body: `{ way, amount, paidOn, note? }` (`way` one of the four recorded ways; `amount` 1 up to still
to pay; `paidOn` a date not in the future; `note` up to 500 characters). Answer: the
whole panel, with `money` (201). With `requestId` in the body (phase 3), it records the payment of that waiting request: the
amount is the request's, and the request turns `paid`. Errors: `nothing_to_pay`, `too_much`,
`cancelled` (409), `request_ended` (409: the request no longer waits), `invalid` (400; also with both
`amount` and `requestId`, or neither). Sends "Payment received" (`contracts/emails.md`). After any
payment, a waiting request for more than what is still to pay ends.

### `DELETE /admin/orders/:id/payments/:collectionId` (phase 2): remove a recorded payment

Writes a Medusa refund of the whole payment marked `metadata.removed` (D30). Answer: the whole
panel, with `money`.
Errors: `online_payment` (409: a Paymob payment can't be removed, FR-015), `already_removed`,
`not_found`. No email.

### `POST /admin/orders/:id/mark-delivered` (003, changed in phase 2)

Body gains `{ collected?: number }`, required when money is still to pay and equal to it: the
cash collected is recorded as a `cash_on_delivery` payment in the same step (FR-014), and the
cash-on-delivery authorization (003) is cancelled once paid in full. The "Order delivered" email
then says it is paid (research R12). Errors: `collected` (400: not what is still to pay),
`nothing_to_pay` (409).

### `POST /admin/orders/:id/payment-requests` (phase 3): request a payment

Body: `{ amount }` (1 up to still to pay; the panel offers the share, D34, `contracts/money.md`).
A waiting request is replaced (its link ends, `replaced`). Answer: the whole panel, with `money`
(201), whose `request` holds the link and the WhatsApp address. Errors: `nothing_to_pay`, `too_much`,
`cancelled`, `online_order` (409: an order paid online in full). Sends "Payment requested".

### `POST /admin/orders/:id/refunds` (phase 4): refund

Body: `{ amount, way: "paymob" | "bank_transfer", collectionId? }` (`collectionId`: which online
payment, when there are several), on an order that is not cancelled. While money is owed back
(paid twice), the refund is of that money: up to owed back, `reason` `overpaid`. With nothing owed
back, it is money given back (FR-020: a goodwill amount), `reason` `given_back`, which lowers what
the order costs, and goes only through Paymob. Through Paymob, up to what can still go back on that
payment (a seven payment: its whole amount only); by bank transfer, only money owed back, up to
owed back (`too_much` otherwise). A cancelled order's bank transfer is made by the cancel (below).
Answer:
`PanelMoney` (201). A Paymob refund that Paymob refuses answers `PanelMoney` with the refund
`failed` and its `failure` (not an error). Sends "Refund" when sent.

### `POST /admin/orders/:id/refunds/:refundId/retry` and `/sent` (phase 4)

`retry`: a `failed` Paymob refund is sent again with a new idempotency key. `sent`: a `to_send`
bank transfer is recorded as sent today, by the caller; the Medusa refund is written then (D32).
Both answer `PanelMoney`. Errors: `wrong_status` (409).

### Cancelling a paid order (phase 4)

`POST /admin/orders/:id/cancel-request/accept` (003) and the new `POST /admin/orders/:id/cancel-paid`
(the panel's "Cancel order", for a request made on WhatsApp; its own path, so Medusa's own
`…/cancel` stays as it is) take `{ kept }` when money was paid: 0 up to the smaller of 30% of the
total (rounded down) and what was paid less refunds (FR-017, contracts/money.md); missing means 0.
Then: `order.metadata.cancel_kept` is set; the rest is refunded, online money first back through
Paymob (one refund per online payment, newest first) and the remainder as a `to_send` bank transfer;
then the order is cancelled with Medusa's own steps but without its automatic refund (research
R11). Errors as 003 plus `too_much_kept`. With nothing paid, `kept` is refused (`invalid`) and the
cancel is 003's. A Paymob refund that fails here leaves the order cancelled and the refund
`failed`, to retry (spec, Edge cases).

## "Casamia settings" (003 D24) gains two fields (phase 3)

`GET`/`POST /admin/casamia-settings`: `{ ordersEmail, paymentSharePercent, paymentLinkDays }`
(`paymentSharePercent` 1–100, `paymentLinkDays` 1–30; `null` means 30 and 7, D34). A field left out
stays as it is.

## Checks

- Every route above: signed out → 401; a body of the wrong shape → 400 `invalid`; an order that
  doesn't exist → 404.
- Each money route is tested twice at once: one succeeds, the other answers from the state the
  first left (SC-003).
- The panel's sums are `contracts/money.md`'s, tested with each example there.
