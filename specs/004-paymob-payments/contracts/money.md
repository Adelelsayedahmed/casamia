# Contract: the money on an order (feature 004, money code, 100% coverage)

The backend works out every amount below (constitution I); the storefront and the panel only show
them. Each example at the end is a test in the backend (the amounts) and, where it shows, in the
storefront and the panel. The bag's money is 003's (`specs/003-cart-checkout/contracts/pricing.md`),
unchanged: the amount paid online at checkout is the checkout's total.

## Rounding

As 003: an amount the site works out is rounded to the nearest whole pound, 50 piasters and up
rounding up, and the rounded amount is both shown and charged. The amount kept on cancellation is
the exception: its cap, 30% of the total, is rounded **down** (never more than 30%). Every amount
typed by the team is whole pounds.

## Amounts

Over every payment collection of the order (D30):

1. **Paid** = the sum of the captures, less refunds marked `removed` (a recorded payment removed by
   mistake adds nothing).
2. **Refunded** = the sum of the `order_refund`s that are `sent` (D32).
3. **Costs** (what the order costs the customer):
   - a cancelled order: the amount kept (`metadata.cancel_kept`, 0 when none);
   - otherwise: the order's total − the `sent` refunds whose reason is `given_back`, never below 0.
4. **Held** = the `order_refund`s that are `to_send` or `pending` (on their way back).
5. **Net** = paid − refunded.
6. **Still to pay** = max(costs − net, 0); 0 on a cancelled order, which asks for nothing.
7. **Owed back** = max(net − costs − held, 0). Above 0, the order is flagged for the team (FR-012),
   and the team's email goes out once each time it rises above 0.
8. **Paid in full** = still to pay is 0 and the order isn't cancelled.
9. Always: net + still to pay − owed back − held = costs, to the pound (SC-004). The one exception:
   Paymob made a refund it was taken to have refused, after the money went back another way, so more
   went back than should have. The team is told ("Check a refund", `contracts/emails.md`).

## The amount asked for (D31, D34)

- **Offered** = min(round(share / 100 × the order's total), still to pay), share =
  `payment_share_percent` (30 when empty).
- **Allowed** = any whole amount from 1 up to still to pay.
- Not offered when still to pay is 0, the order is cancelled, or it was ordered to pay online and is
  paid in full.

## Kept on cancellation (FR-017)

- **Allowed** = 0 up to min(floor(30% × the order's total), paid − refunded − held): never more than
  was paid less refunds, sent or on their way. Default 0.
- **Refunded on cancelling** = net − held − kept, online money first (each online payment newest first, up
  to what can still go back on it), then the rest by bank transfer (`to_send`).

## Refunds (FR-018 to FR-020)

- **On an online payment** = up to its amount less what was already refunded or is on its way back
  through Paymob on it, and never more than owed back while money is owed back or the order is
  cancelled, or than what is left of the money paid otherwise. A seven payment: its whole amount
  only, or nothing.
- **Reason**: on a cancelled order, `cancelled`; otherwise `overpaid` for an amount up to
  what is owed back, else `given_back` (above it only from Paymob's own dashboard, so the customer is
  never asked for it again).
- **By bank transfer** = only money owed back (up to owed back), or a cancelled order's rest after
  Paymob. Money given back (`given_back`, FR-020) goes only through Paymob.
- **Seen**: a refund, or another try, is made only while what went back or is on its way (refunded +
  held) and owed back are as the team saw them (`contracts/admin-api.md`).
- A `failed` refund counts nowhere (not refunded, not held), so owed back shows it again until it
  is tried again or sent by bank transfer.

## Examples (each one a test)

| #   | Order                                                                                  | What happens                                                            | Paid    | Refunded | Costs  | Still to pay | Owed back                   |
| --- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------- | -------- | ------ | ------------ | --------------------------- |
| 1   | Mona, Nile sofa 68,000 + Alexandria 1,500 = 69,500, online                             | Paymob confirms 69,500                                                  | 69,500  | 0        | 69,500 | 0            | 0                           |
| 2   | Karim, custom sofa 83,658 + 1,500 = 85,158, cash on delivery                           | Offered: round(0.3 × 85,158 = 25,547.4) = 25,547; paid through the link | 25,547  | 0        | 85,158 | 59,611       | 0                           |
| 3   | Example 2, then delivered                                                              | 59,611 collected on delivery                                            | 85,158  | 0        | 85,158 | 0            | 0                           |
| 4   | 85,158, 75,158 already paid                                                            | Offered: min(25,547, 10,000) = 10,000                                   | 75,158  | 0        | 85,158 | 10,000       | 0                           |
| 5   | 1,005, cash on delivery                                                                | Offered: round(301.5) = 302                                             | 0       | 0        | 1,005  | 1,005        | 0                           |
| 6   | Nadia, 40,000                                                                          | 10,000 cash at the showroom, then 30,000 by card machine                | 40,000  | 0        | 40,000 | 0            | 0                           |
| 7   | 40,000                                                                                 | 10,000 recorded twice by mistake, one removed                           | 10,000  | 0        | 40,000 | 30,000       | 0                           |
| 8   | Example 1, paid twice (two tabs)                                                       | A second 69,500 confirmed                                               | 139,000 | 0        | 69,500 | 0            | 69,500 (flagged)            |
| 9   | Example 8                                                                              | 69,500 refunded through Paymob, `overpaid`, sent                        | 139,000 | 69,500   | 69,500 | 0            | 0                           |
| 10  | Example 1, cancelled, nothing kept                                                     | 69,500 back through Paymob, sent                                        | 69,500  | 69,500   | 0      | 0            | 0                           |
| 11  | Example 1, cancelled, 30% kept                                                         | Kept up to floor(0.3 × 69,500) = 20,850; 48,650 back through Paymob     | 69,500  | 48,650   | 20,850 | 0            | 0                           |
| 12  | Example 6's first step (10,000 cash), cancelled, nothing kept                          | 10,000 to send by bank transfer (held)                                  | 10,000  | 0        | 0      | 0            | 0                           |
| 13  | Example 12                                                                             | The transfer recorded as sent                                           | 10,000  | 10,000   | 0      | 0            | 0                           |
| 14  | Example 2, cancelled                                                                   | Kept allowed up to min(floor(25,547.4) = 25,547, 25,547) = 25,547       | 25,547  | 0        | 25,547 | 0            | 0                           |
| 15  | Example 1                                                                              | 5,000 given back through Paymob (goodwill), sent                        | 69,500  | 5,000    | 64,500 | 0            | 0                           |
| 16  | Example 2                                                                              | 1,000 given back through Paymob, sent                                   | 25,547  | 1,000    | 84,158 | 59,611       | 0                           |
| 17  | Example 10, but Paymob refuses the refund                                              | The refund `failed`                                                     | 69,500  | 0        | 0      | 0            | 69,500 (flagged; try again) |
| 18  | 30,000 cash at the showroom + 39,500 online on a 69,500 order, cancelled, nothing kept | 39,500 back through Paymob; 30,000 to send by bank transfer             | 69,500  | 39,500   | 0      | 0            | 0                           |
| 19  | Example 2, a late second payment through a replaced link (25,547)                      | Recorded on the order                                                   | 51,094  | 0        | 85,158 | 34,064       | 0                           |
| 20  | An amount from Paymob that doesn't divide by 100 (piasters)                            | Refused (`paymob_mismatch`), nothing recorded                           | —       | —        | —      | —            | —                           |

Every example also checks rule 9 of Amounts; for example 12: net 10,000 + 0 − 0 − held 10,000 = 0 = costs.
