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
| `POST /admin/workflows-executions/:workflow_id/run` | Runs any of Medusa's workflows by name, its refund and cancel ones too; no page of the admin uses it | 4 |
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
              paymentId: string                         // the payment a refund through Paymob names (phase 4)
              removable: boolean }[]                    // recorded by hand, and none of its money went back
  request: { id: string; amount: number; until: string; status: "waiting" | "paid" | "ended" | "replaced"
             askedAt: string; askedBy: string | null
             link: string; whatsapp: string } | null    // the latest request (phase 3)
  offer: { amount: number; sharePercent: number; linkDays: number } | null
                                                        // what "Request payment" fills in; null: nothing to ask for
  refunds: { id: string; way: "paymob" | "bank_transfer"; reason: "cancelled" | "overpaid" | "given_back"
             amount: number; status: "to_send" | "pending" | "sent" | "failed"; failure: string | null
             at: string; by: string | null
             sentAt: string | null; sentBy: string | null
             paymentId: string | null; canRetry: boolean }[]  // phase 4, oldest first
  refundable: { online: { paymentId: string; max: number; wholeOnly: boolean }[]
                bankTransfer: number }                  // the most one refund can send back now (phase 4)
  cancel: { most: number; net: number                   // what can be kept, and what there is to share
            online: { id: string; amount: number; back: number; method: string }[] } | null
                                                        // null: cancelling asks nothing (phase 4)
  paid: number; refunded: number; costs: number; stillToPay: number; owedBack: number
  goneBack: number                                      // refunded, or on its way back (phase 4, `seen`)
  kept: number | null
  can: { record: boolean                                // phase 2; request in 3, cancel in 4
         request: boolean; cancel: boolean }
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
`has_refunds` (409: money of it went back, or refunds on their way need it; phase 4), `not_found`.
No email.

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

Body: `{ way: "paymob", paymentId, amount, seen }` (`paymentId`: which payment made online) or
`{ way: "bank_transfer", amount, seen }`. `seen` is `{ goneBack, owedBack }`, the panel's money as it
was when the form was opened: when either is not the same any more, someone refunded or paid
meanwhile, and it is refused (`money_moved`, 409), so a second press or a second person never sends
the same money back twice. While money is owed back (paid twice; or on a cancelled order, a
late payment or a refund that failed), the refund is of that money: up to owed back, `reason`
`overpaid`, or `cancelled` on a cancelled order. With nothing owed
back, it is money given back (FR-020: a goodwill amount), `reason` `given_back`, which lowers what
the order costs, and goes only through Paymob. Through Paymob, up to what can still go back on that
payment (a seven payment: its whole amount only, else `whole_only`), and up to what is left of the
money paid; by bank transfer, only money owed back, up to owed back (`too_much` otherwise;
`nothing_to_refund` when nothing can go back that way; all 409).
Answer: the whole panel, with `money` (201). A Paymob refund that Paymob refuses answers it with the
refund `failed` and its `failure` (not an error). Sends "Refund" when sent.

### `POST /admin/orders/:id/refunds/:refundId/retry` and `/sent` (phase 4)

`retry`: body `{ seen }`, as above (`money_moved`). A `failed` Paymob refund is sent again, while its
money is still to go back (`nothing_to_refund`, 409, once it went back another way). `sent`: a `to_send` bank transfer is
recorded as sent today, by the caller; the Medusa refund is written then (D32). Both answer the whole
panel. Errors: `wrong_status` (409), `not_found`.

### Cancelling a paid order (phase 4)

`POST /admin/cancel-requests/:id/accept` (003) and the new `POST /admin/orders/:id/cancel-paid`
(the panel's "Cancel order", for a request made on WhatsApp; its own path, so Medusa's own
`…/cancel` stays as it is) take `{ kept }` when money was paid: 0 up to the smaller of 30% of the
total (rounded down) and what was paid less refunds, sent or on their way (FR-017,
contracts/money.md); missing means 0.
Then, in one step that is undone whole if any part fails: `order.metadata.cancel_kept` is set; the
rest is written as refunds, online money first back through Paymob (one refund per online payment,
newest first) and the remainder as a `to_send` bank transfer; and the order is cancelled with
Medusa's own steps but without its automatic refund (research R11). Only then is Paymob asked for its
refunds. Errors as 003 plus `too_much_kept` (409). With nothing paid, `kept` is refused (`invalid`) and the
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
