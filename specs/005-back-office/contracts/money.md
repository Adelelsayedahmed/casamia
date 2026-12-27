# Contract: money in feature 005 (money code, 100% coverage)

Added to `specs/004-paymob-payments/contracts/money.md`, which stays in force. Amounts are whole
pounds; the backend works them out and the pages show them. Each example is a test.

## Changed rules

- **Costs** (004's rule 3), for an order not cancelled: the total − the `sent` refunds given back −
  **the `amount` of each return the Owner settled** (`return_request.amount`, D42), never below 0.
- **Kept on cancellation** (004): 0 when production never started (`order_progress.production_started`)
  or nothing on the order was made to order; otherwise as 004, up to min(floor(30% × total), paid −
  refunded − held) (FR-007).
- **Reason** of a refund: `returned` when it is made by settling a return. It lowers nothing itself;
  the return already did.

004's rule 9 still holds: net + still to pay − owed back − held = costs.

## A return's amount (FR-036, FR-038)

1. **Pieces** = for each line, what was paid for it after discounts, in proportion: floor(line total ×
   pieces returned so far, this return included ÷ quantity) − what earlier returns of that line
   counted (each return keeps it, `items[].paid`; a declined one counts nothing), never below 0. The last
   piece takes the remainder, so all the pieces together make the line's total. Only pieces that were
   delivered can be returned, not one added to the order afterwards.
2. **Trip** = the governorate's delivery fee today, when the pieces are collected and **every** piece
   of the request is a change of mind; otherwise 0. A governorate without a fee: 0. Free-delivery
   offers don't change it.
3. **First delivery** = what is left of the delivery fee paid on the order, when this return completes
   every piece delivered and every returned piece of it was `faulty` or `wrong_piece`; otherwise 0. Each
   return keeps its part (`delivery`), so the fee never goes back twice.
4. **Offered** = max(pieces − trip + first delivery, 0). It is what the customer is shown before
   sending, and what the Owner is offered (`offered`).
5. **Settled** (`amount`) = any whole amount the Owner types, 0 up to the order's present costs. The form
   starts from what it comes to now (`comesTo`): what was offered, but with the first delivery only when
   every piece delivered really is back (`received` or `refunded`) with something wrong with it. So a
   return that was told the fee comes to less while another is declined or not back, and the one that
   completes the order has it (example 35). What is settled above the pieces is kept as its `delivery`.
6. **Sent back** = max(net − held − the new costs − what was already owed back, 0): online money
   first, newest payment first, up to what each can still send back, then the rest by bank transfer
   (004's split; a seven payment goes back whole or not at all). It can never be more than was paid and
   not yet refunded.

On an order not paid in full the return first lowers what is still to pay (example 27).

## A return's last day

The day the order was delivered is day 0, in Egypt: `changed_mind` up to and including day 14,
`faulty` and `wrong_piece` up to and including day 30. A refund is due on day 7 after the pieces came
back (FR-040).

## Reports (FR-042, FR-043)

For a period of days in Egypt:

- **Orders placed**: number and sum of totals by the day placed, cancelled ones included; **orders
  cancelled**: number and sum of totals by the day cancelled.
- **Collected**, by way: captures not removed, on the day paid (`paid_on` for a recorded one).
- **Refunded**: `order_refund`s sent, on the day sent. **Net** = collected − refunded.
- **Best sellers**: pieces and what was paid for them on orders placed in the period, less cancelled
  orders and settled returns; the first ten.
- **Still to pay**: cash-on-delivery orders with still to pay above 0, as they stand now.
- An order whose amounts the money code refuses (over 99 of a piece, piasters, a code above its pieces)
  is in no figure, and is named in `notCounted`.

## Examples (each one a test)

The order: 4 cushions at 1,200 from stock = 4,800 + Alexandria 1,500 = 6,300, paid online, unless
said otherwise.

| # | What happens | Offered | Sent back | Costs after | Still to pay |
|---|---|---|---|---|---|
| 21 | 2 cushions, changed mind, collected | 2,400 − 1,500 = 900 | 900 through Paymob | 5,400 | 0 |
| 22 | The same, brought to the showroom | 2,400 | 2,400 through Paymob | 3,900 | 0 |
| 23 | All 4, faulty, collected | 4,800 + 1,500 = 6,300 | 6,300 through Paymob | 0 | 0 |
| 24 | 1 cushion, changed mind, collected | max(1,200 − 1,500, 0) = 0 | Nothing | 6,300 | 0 |
| 25 | 1 faulty and 1 of another colour changed mind, collected (each line of an order has one reason in a request) | 2,400, no trip | 2,400 through Paymob | 3,900 | 0 |
| 26 | A line of 3 pieces that cost 1,000 after a code, returned one by one to the showroom | 333, then 333, then 334 | The same | Less 1,000 in all | 0 |
| 27 | Two 5,000 pieces, delivery free, 10,000; 3,000 paid in cash; one piece returned to the showroom | 5,000 | Nothing | 5,000 | 2,000 |
| 28 | Example 27 with 8,000 paid in cash | 5,000 | 3,000 by bank transfer | 5,000 | 0 |
| 29 | Example 22, and Paymob refuses the refund | 2,400 | Nothing yet; 2,400 owed back, flagged | 3,900 | 0 |
| 30 | Example 22 after 500 was given back | 2,400 | 2,400 through Paymob | 5,800 − 2,400 = 3,400 | 0 |
| 31 | Example 23 after 500 was given back | 6,300, settled at most 5,800 | 5,800 through Paymob | 0 | 0 |
| 32 | 004's example 11 with production never started | — | Kept 0: all 69,500 | 0 | 0 |
| 33 | 004's example 11 once in production, then moved back to Placed | — | Kept up to 20,850 | Kept | 0 |
| 34 | 004's example 11, but every piece sold from stock | — | Kept 0: all 69,500 | 0 | 0 |
| 35 | 2 faulty, then the other 2 faulty; the first is declined and asked for again; the second is settled first | 2,400; 3,900; again 2,400 | The second comes to 2,400, the first to 3,900 | 0 | 0 |

004's tests that keep money on a cancelled order start its production first: the order in them
changes, not the amounts they expect.
