# Data model: Payments with Paymob (feature 004)

Phase 1 of `/speckit-plan`, 2026-12-24.

**Status: approved by Adel on 24 Dec 2026** (https://claude.ai/artifact/EruRyVdBqBBsXi6T4mVSBq):
the recommended option in each decision (D30 A, D31 A, D32 A, D33 A; D29, D34 and D35 as
proposed). Two fields found while building phase 1 were added on 24 Dec 2026, Adel asking for
the best practice: Paymob's page secret in D29's `data` (`client_secret`) and the checkout's
language in D33's hold (`locale`). The other options stay below for the record. Any change goes back to Adel first
(constitution, Data Model Decisions). The numbering continues
001's D1–D6, 002's D7–D16 and 003's D17–D28, so every decision has one name.

Feature 004 adds **two small custom modules**, `payment_request` (D31) and `order_refund` (D32), and
a few extra fields on Medusa's own records (D29, D30, D33, D34, D35). Every amount of money stays in
Medusa 2.23.2's payment records (collections, sessions, payments, captures, refunds), so Medusa's
own order totals stay right (research R8).

## Already decided

| What | Where it is stored | Decided |
|---|---|---|
| Cash on delivery | 003's payment collection on the order, with one `pp_system_default` payment authorized for the total ("to collect on delivery") | Adel, 20 Dec 2026 (003 data model) |
| An order paid online | Placed only once Paymob confirms the payment; nothing exists before but the bag | Adel, 24 Dec 2026 (spec, Clarifications) |
| The payment link | Sent by email, and by the team's own WhatsApp ("Send on WhatsApp", "Copy link") | Adel, 24 Dec 2026 (spec, Clarifications) |
| The team's email address | 003's `Store.metadata.orders_email` (D24) | Adel, 20 Dec 2026 |
| What a paid order keeps when cancelled | Nothing by default; at most 30% of the total once production started; never more than was paid | Adel (`docs/decisions.md`, Orders and money 11) |

## Medusa's own models used as they are

| Spec entity | Medusa model | Notes |
|---|---|---|
| Payment (online) | `PaymentCollection` + `PaymentSession` + `Payment` of the provider `pp_paymob_paymob`, captured in full; its `data` (D29) | One collection for the bag's checkout payment, one for each requested payment |
| Payment (recorded by the team) | A `PaymentCollection` of its own on the order, with one `pp_system_default` payment captured at once (D30) | `Capture.created_by` is who recorded it |
| Payment removed by mistake | A Medusa `Refund` of the whole payment, `metadata.removed` (D35) | `Refund.created_by` and `created_at`: who removed it and when |
| Money given back | A Medusa `Refund` on the payment it came from (Paymob's through the provider) (D32) | Status `pending`, `succeeded` or `failed`, and an idempotency key |
| Order ↔ payments | Medusa's order ↔ payment collection link | Several collections per order |
| Stock held while paying | Medusa `ReservationItem`s, `metadata.payment_hold` (D33, D35) | Removed when the hold ends |

## Decisions (approved by Adel, 24 Dec 2026)

### D29. Paying online (one proposal)

The bag's payment collection (003) gets a session of the provider `pp_paymob_paymob` for the
checkout's total. Its `data`, which Medusa keeps on the session and copies to the payment:

| Field | What it holds |
|---|---|
| `intention_id`, `intention_order_id` | Paymob's ids for this attempt (research R2); the confirmation is matched by `intention_order_id`, which Paymob signs (R3) |
| `client_secret` | The secret that opens Paymob's page for this attempt. It opens only this one payment's page, as the address in the shopper's browser already does; kept so "Return to payment" and "Place order and pay" sent again open the same page (FR-006). Medusa's own Stripe provider keeps its payment's secret the same way (added 24 Dec 2026) |
| `expires_at` | When the attempt ends (30 minutes) |
| `transaction_id` | Paymob's reference, once paid |
| `method` | `card` \| `apple_pay` \| `wallet` \| `valu` \| `souhoola` \| `seven`, from Paymob's notice |
| `card_last4` | The card's last four digits (Paymob's masked number), or empty |
| `paid_at` | When Paymob confirmed it |

Nothing about the card or wallet beyond these is ever received (FR-003). A requested payment (D31)
uses the same fields on its own collection.

### D30. Payments the team records

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Each recorded payment is its own Medusa payment collection on the order, with one manual payment captured at once. `PaymentCollection.metadata.recorded` = `{ way, paid_on, note }`: `way` = `cash_showroom` \| `card_machine` \| `cash_on_delivery` \| `bank_transfer`; `paid_on` = the date (Egypt time); `note` up to 500 characters, may be empty. Removing one by mistake writes a Medusa refund of it marked `metadata.removed` (D35) | Each payment is its own record in Medusa's order, totals and reports; removing one never blocks recording another | One collection per payment (a handful per order) |
| B | One more capture on 003's cash-on-delivery payment for each recorded payment, its way and note in the capture's `metadata` | One collection per order | Medusa refuses captures beyond the amount authorized at checkout, and a removed payment keeps counting against it, so the team could be blocked from recording the real payment |

### D31. Payment requests

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `payment_request`, table `payment_request`: `id` (prefix `preq`), `amount` (whole pounds, 1 up to what is still to pay), `key_hash` (SHA-256 of the link's key, which is made from the request's id and the server's secret as the order page's is, 003 D21; the key itself is never stored), `expires_at` (date), `status` (`waiting` \| `paid` \| `ended` \| `replaced`, starts `waiting`), `created_by` (the team member's user id), timestamps (`created_at` is when it was asked). Links: payment_request → order (several over time; at most one waiting), payment_request → payment collection (one each: the request's own collection for its amount, paid online through Paymob or recorded by the team, D30). Removed with its order | Each request kept with its status and who asked; the link is found by its key alone; typed fields | One small module and migration |
| B | The request is its payment collection: `PaymentCollection.metadata.request` = `{ key_hash, expires_at, status, created_by }`, and the link's address carries the order id and the key | No migration | Untyped; finding a link means reading the order first; a request's status lives inside a JSON field |

Status: `waiting` until paid; `paid` when it is paid online on its own collection, or recorded by the
team (a recorded collection of its own, D30; the request's is then cancelled, as Medusa drops a
collection's other sessions when it is marked paid, and a customer still on Paymob's page would be
lost); `ended` when its link runs out (7 days to start, D34), the order is cancelled, or less than
its amount is still to pay; `replaced` when the
team changes the amount (a new request is made). An ended or replaced request's unpaid collection is
cancelled in Medusa.

### D32. Refunds

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `order_refund`, table `order_refund`: `id` (prefix `oref`), `amount` (whole pounds), `way` (`paymob` \| `bank_transfer`), `reason` (`cancelled` \| `overpaid` \| `given_back`), `status` (`to_send` \| `pending` \| `sent` \| `failed`), `failure` (Paymob's reason, empty unless failed), `sent_at` (date, empty until sent), `created_by`, `sent_by` (user ids), timestamps. Link order_refund → order (several). The money itself is a Medusa refund on the payment it came from, marked `metadata.order_refund_id` (D35): through Paymob for `paymob`; recorded without calling Paymob for `bank_transfer` once the team records it as sent | One list of refunds for the panel and the order page, each with its way, status and a failed refund's reason, as the spec's Refund entity; `reason` tells money given back (which lowers what the order costs, FR-020) from money paid twice | One small module and migration, beside Medusa's refunds |
| B | Medusa's refunds only. "To refund by bank transfer" is worked out from the amounts; a failed Paymob refund's reason shows when it happens and goes to the log | No migration | A failed refund's reason is gone after a reload; nothing tells a goodwill refund from returning money paid twice, so "still to pay" can come out wrong |

A cancelled paid order also keeps the amount kept: `Order.metadata.cancel_kept` (D35).

Added while building phase 4 (25 Dec 2026, for Adel to review), as a pending or failed refund has no
Medusa refund yet to hold them:

- `payment_id`: the id of the Medusa payment a refund through Paymob goes back on (empty for a bank
  transfer), which says which card or wallet it goes to.
- `paymob_refund_id`: Paymob's own number for it (text, empty until Paymob gives one, and again when it
  is tried again), so Paymob's messages are matched to the right refund.

`created_by` is `paymob` for a refund made at Paymob by nobody here (contracts/paymob.md).

### D33. The bag while it is being paid

From "Place order and pay" until Paymob answers (at most 30 minutes), the shopper is on Paymob's
page and could change the bag in another tab, or someone else could buy the last one-of-a-kind
piece or the code's last use.

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | The bag is held: `Cart.metadata.payment_hold` = `{ session_id, amount, until, locale }` (`locale` = the checkout's language, `en` \| `ar`, for the order and its emails when Paymob confirms; added 24 Dec 2026); while held the bag can't be changed (the bag and checkout say a payment is open, with "Return to payment" and "Pay on delivery instead"). Its pieces are reserved at the Workshop (Medusa reservations, `metadata.payment_hold`) and its code's use is counted, so nothing can run out meanwhile. The hold ends when the order is placed (handed to the order), when Paymob reports it failed, when the shopper lets go, or when it runs out (research R4) | The order is always exactly what was paid for; the spec's "something runs out" case can't happen, so no order is flagged for it | The last one-of-a-kind piece shows as sold out to others for up to 30 minutes while someone pays |
| B | The bag is held as in A (no changes while paying), but nothing is reserved: if the last piece or the code's last use went to someone else meanwhile, the payment is refunded in full through Paymob at once, no order is placed, and the shopper and the team get an email | Nothing held from other shoppers | A shopper who paid can end up with a refund and no order (rare: one-of-a-kind and ready-made pieces, limited codes) |

Adel picked A; the spec's edge case now reads "Nothing runs out while the shopper is on Paymob's
page".

### D34. The share asked for and the link's life (one proposal)

Two settings on 003's "Casamia settings" panel (Store page), kept in `Store.metadata` beside
`orders_email` (D24): `payment_share_percent` (whole number 1–100; empty means 30) and
`payment_link_days` (whole number 1–30; empty means 7) (FR-026).

### D35. Extra fields on Medusa's own records (one proposal)

| Record | Field | What it holds |
|---|---|---|
| Payment session and payment (`pp_paymob_paymob`) | `data` | D29 |
| Payment collection (recorded by the team) | `metadata.recorded` | `{ way, paid_on, note }` (D30), and `request_id` when the team recorded it on a request (D31; added 25 Dec 2026) |
| Refund | `metadata.removed` | `true` when the team removed a recorded payment made by mistake (D30) |
| Refund | `metadata.order_refund_id` | The refund it belongs to (D32 A) |
| Order | `metadata.cancel_kept` | The amount kept when a paid order was cancelled, whole pounds (D32) |
| Bag | `metadata.payment_hold` | `{ session_id, amount, until, locale }` while a payment is open (D33) |
| Reservation | `metadata.payment_hold` | The bag's id, for a reservation made while paying (D33 A) |
| Store | `metadata.payment_share_percent`, `metadata.payment_link_days` | D34 |

## Validation rules (from the spec)

- Every amount is whole pounds, in EGP. A requested amount is the share of the order's total,
  rounded to the nearest pound (half up), capped at what is still to pay; the team may type any
  whole amount from 1 up to what is still to pay (FR-007).
- A recorded payment is 1 up to what is still to pay (FR-013); its date is not in the future.
- The amount kept on cancellation is 0 up to the smaller of 30% of the order's total (rounded down
  to the pound) and what was paid less refunds (FR-017, `contracts/money.md`).
- A refund is 1 up to what can still be refunded from that way: through Paymob, up to what was paid
  online less what was refunded or is on its way back through Paymob; by bank transfer, up to what
  is owed back, or, when a paid order is cancelled, the rest after Paymob (FR-018 to FR-020). Money
  given back on an order not cancelled (FR-020) goes only through Paymob. A seven payment is
  refunded in full only (research R10).
- A Paymob payment is never removable (FR-015).
- At most one waiting request per order; none on a cancelled order or one with nothing left to pay
  (FR-007, US2 scenario 7).

## Money on an order (`contracts/money.md`, money code at 100%)

- **Paid** = all captures − refunds marked `removed`, over every collection of the order.
- **Refunded** = refunds sent (Paymob succeeded, bank transfer recorded).
- **Costs** = for a cancelled order, the amount kept; otherwise the order's total − refunds whose
  reason is `given_back`.
- **On its way back** = refunds to send or pending.
- **Still to pay** = costs − (paid − refunded), never below 0. **Owed back** (the spec's money
  "flagged for refund") = (paid − refunded) − costs − on its way back, never below 0: when above 0
  the order is flagged for the team (FR-012).
- Always: paid − refunded + still to pay − owed back − on its way back = costs (SC-004).

## State changes

- **Bag**: open → held while paying (D33) → placed (order) | open again (payment failed, let go, or
  ran out).
- **Payment request**: waiting → paid | ended | replaced.
- **Order refund**: `paymob`: pending → sent | failed (failed → pending again on "Try again", or a
  new `bank_transfer` refund); `bank_transfer`: to_send → sent.
- **Order** (003): placed → delivered | cancelled, unchanged; payments never change it by themselves
  (FR-012).
