# Contract: the bag's money (feature 003, money code, 100% coverage)

The backend works out every amount below (constitution I). The storefront only formats them. Each
example at the end is a test, in the backend (the amounts) and in the storefront (how they show).
Custom size prices and sale prices are 002's (`specs/002-catalogue/contracts/pricing.md`), used as
they are.

## Rounding

As `docs/decisions.md`, Orders and money 9: an amount the site works out is rounded to the
nearest whole pound, 50 piasters and up rounding up, when it is worked out. The rounded amount is
both shown and charged. Typed amounts (prices, fees, fixed codes, minimums) are whole pounds
already.

## Amounts

1. **Line total** = unit price × quantity. The unit price is:
   - the variant's calculated price (VAT included, the sale price while a sale runs), or
   - a custom size's price from its rule.
2. **Pieces** (subtotal) = the sum of the line totals of the lines that can be ordered. A line
   marked unavailable (FR-008: sold out, hidden or deleted product, custom size no longer allowed)
   stays in the bag with its own line total, but adds nothing to the pieces, the discount, the
   total or the VAT; it blocks checkout until it is removed, so the order never counts it.
3. **Coupon discount** (D19), on the pieces only, sale prices included:
   - **percentage p**: discount = round(p / 100 × pieces);
   - **fixed amount F**: discount = min(F, pieces);
   - a code below its minimum order, ended, used up or unknown takes off nothing (FR-031).
4. **Sharing the discount between lines**, which is how Medusa keeps it (one adjustment per
   line), so the lines always add up to the discount:
   - each line's share, before rounding, is discount × line total / pieces;
   - each share is first rounded down;
   - the pounds still missing go one each to the lines with the largest fractions (ties: the
     larger line first).
   - So no line gets more than its own total.
5. **Delivery fee** = the chosen governorate's fee, once per order (D18):
   - 0 shows "Free";
   - no fee means the order cannot be placed.
   - A coupon code never discounts the fee. Only a free-delivery offer waives it (item 6).
6. **Free-delivery offer** (D26, FR-047): the fee is waived (shown crossed out, then "Free")
   when any offer has all its conditions met:
   - today (Egypt time) is within its dates;
   - the governorate is one it covers (none chosen = all);
   - its code is applied, if it has one;
   - if it names categories or collections, every piece in the bag is in one of them (a category
     covers its sub-categories);
   - pieces − discount ≥ its minimum (none = 0).
   A waived fee adds nothing to the total or the VAT. The order keeps the offer and the fee it
   waived.
7. **Total** = pieces − discount + delivery fee (0 when waived).
8. **VAT**:
   - **Shown**: "Includes EGP {vat} VAT (14%)", with vat = round(total × 14 / 114).
   - **Kept on the order**: the exact VAT, with piasters. This is Medusa's tax lines on the lines
     and the fee, which are all at 14%, so it equals total × 14 / 114 before rounding.

## Checks

- **Prices from the browser are ignored**: a price, discount, fee or total sent by the browser is
  never used. The only total it sends is `expected_total`, which is compared with the backend's
  own total, never used in its place (R4, SC-003).
- **Placing re-checks everything**: placing works everything out again (R4). A different total
  answers 409 with the new amounts (FR-014).
- **No piasters in discounts**: a discount line with piasters never reaches an order. The bag
  check rounds and shares again before placing (R12).

## Examples (each one a test)

| # | Bag | Code | Delivery | Discount (lines) | Total | VAT shown (exact) |
|---|---|---|---|---|---|---|
| 1 | Sofa EGP 68,000 | none | 1,500 | 0 | 69,500 | 8,535 (8,535.09) |
| 2 | Custom sofa 242 × 100 × 85 cm → 83,658 (002) | none | 1,500 | 0 | 85,158 | 10,458 (10,458.00) |
| 3 | EGP 47,990 | 10% | none chosen yet | 4,799 | 43,191 before delivery | 5,304 (5,304.16) |
| 4 | Sale: 15% off EGP 47,990 → 40,792 (002) | none | none chosen yet | 0 | 40,792 before delivery | 5,010 (5,009.54) |
| 5 | Sofa 68,000 + sale armchair 40,792 | 10% | 1,500 | 10,879 (6,800 + 4,079) | 99,413 | 12,209 (12,208.61) |
| 6 | Sofa 68,000 + sale armchair 40,792 | EGP 500 | 1,500 | 500 (313 + 187) | 109,792 | 13,483 (13,483.23) |
| 7 | EGP 47,990 | EGP 50,000 | 1,500 | 47,990 (never more than the pieces) | 1,500 | 184 (184.21) |
| 8 | 2 × sale armchair 40,792 = 81,584 | 10% | Free (0) | 8,158 (8,158.4 rounded down) | 73,426 | 9,017 (9,017.23) |
| 9 | EGP 47,995 | 10% | none chosen yet | 4,800 (4,799.50 rounds up) | 43,195 before delivery | 5,305 (5,304.65) |
| 10 | EGP 47,990 | 10%, minimum 50,000 | none chosen yet | 0 ("below_minimum") | 47,990 before delivery | 5,894 (5,893.51) |
| 11 | Throws and cushions EGP 6,200; offer "Textiles from 5,000" | none | 1,500 waived: Free | 0 | 6,200 | 761 (761.40) |
| 12 | Sofa 68,000 + throws 5,400; the same offer | none | 1,500 (the sofa is not a textile) | 0 | 74,900 | 9,198 (9,198.25) |
| 13 | Mattress 24,000 + pillows 1,800; offer "Mattresses and Textiles from 20,000" | none | 1,500 waived: Free | 0 | 25,800 | 3,168 (3,168.42) |
| 14 | EGP 52,000; offer "from 50,000", no categories | 10% | 1,500 (52,000 − 5,200 = 46,800, under 50,000) | 5,200 | 48,300 | 5,932 (5,931.58) |

Before a governorate is chosen, the bag shows the pieces, the discount and their own VAT line, and
says delivery is added at checkout. The total always includes the fee once one is chosen.
