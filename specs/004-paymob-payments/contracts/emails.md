# Contract: the emails (feature 004)

Added to `specs/003-cart-checkout/contracts/emails.md`, whose rules stay: sent by the worker, one
idempotency key per email (`<event>:<id>`), retried every 10 minutes for 24 hours, texts in
`apps/backend/src/emails/messages/en.json` and `ar.json` (or editable in the admin, as Adel answers
in each phase, `docs/content-model.md`), the customer's in the order's language and right to left
in Arabic, the team's in English to `orders_email` (D24). Every customer email shows the order
number and links to the order's page (FR-022).

| Email | Sent when | To | Holds | Phase |
|---|---|---|---|---|
| Order placed (changed) | `order.placed` | Customer | As 003; for an order paid online, "Paid online · EGP 69,500" with the way (card ending 4242, Apple Pay, wallet, valU, souhoola or seven) in place of the cash-on-delivery note | 1 |
| New order (changed) | `order.placed` | Team | As 003, plus "Paid online" or "Cash on delivery" | 1 |
| Payment received | `casamia.payment.received` (a requested payment paid online, or a payment the team records) | Customer | The amount, how, the date, the total paid and what is still to pay. Not sent for cash recorded while marking delivered: "Order delivered" says it is paid instead (research R12) | 2 |
| Order delivered (changed) | `delivery.created` | Customer | As 003, plus "Paid in full" when nothing is left | 2 |
| Payment requested | `casamia.payment_request.created` | Customer | The amount, why ("to start your order"), "Pay EGP 25,547" (the pay link), until when it works, the order page link, WhatsApp to ask | 3 |
| Requested payment paid | `casamia.payment.received` for a request paid online | Team | Number, customer, amount, still to pay, link to the order in the admin | 3 |
| Money to refund | `casamia.payment.owed_back` (owed back rose above 0: paid twice, a payment on a cancelled order; phase 4: a refund that failed later than the team's own click, which shows it on the panel) | Team | Number, amount, why, link to the order in the admin | 1 |
| Order cancelled (changed) | `order.canceled` | Customer | As 003; with money paid on it, what was paid, what Casamia keeps (when above 0), each refund with how it comes back, and how long that takes, in place of "nothing to pay" | 4 |
| Refund | `casamia.refund.sent` (a Paymob refund confirmed, or a bank transfer recorded as sent) | Customer | The amount, how (to the card or wallet; by bank transfer), when to expect it (Paymob's 5–14 working days for cards; the team's transfer), the order page link | 4 |
| Check a refund | `casamia.refund.unexpected` (Paymob made a refund the order was not waiting for: given up on, or made in Paymob's own dashboard) | Team | Number, customer, amount, Paymob's number for it, what to check, link to the order in the admin | 4 |

The "Order placed" email for an order paid online goes out once, when the order is placed on
Paymob's notice (FR-004), never on the return page. A refund that fails sends nothing to the
customer; the team sees it on the panel.
