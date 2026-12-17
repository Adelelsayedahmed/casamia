# Contract: custom size pricing (money code, 100% coverage)

The one function that prices a custom size, in the `custom_size` module
(`apps/backend/src/modules/custom-size/pricing.ts`), and its rules. Source: `docs/decisions.md`,
Products; spec FR-012 to FR-024; research R7. The store route in `store-api.md` calls it; nothing
else works out a custom price.

## Input

```ts
type Measure = "volume" | "area"
type PriceMethod = "straight_line" | "next_size_up"

type Rule = {
  measure: Measure
  priceMethod: PriceMethod
  lengthCm: { min: number; max: number }
  widthCm: { min: number; max: number }
  heightCm: { min: number; max: number } | null   // null for area rules
}

type StandardSize = {          // the product's variants with the shopper's other options
  lengthCm: number; widthCm: number; heightCm: number | null
  priceEgp: number             // current price, sale price while a sale is on; whole pounds
}

type CustomSize = { lengthCm: number; widthCm: number; heightCm: number | null }
```

Custom sizes are whole cm and prices whole pounds; anything else is refused before pricing.
Standard sizes (the variants') may have fractions, kept as typed (Adel, 16 Dec 2026): every side
is first scaled by the same power of ten to a whole number, so the arithmetic stays exact.

## Output

```ts
type Result =
  | { status: "priced"; amountEgp: number }        // whole pounds, VAT included
  | { status: "outside_limits" }                   // show no price, offer WhatsApp
```

## Rules

1. **Limits.** Each side the rule uses must be within its min and max, both included (70 and 300
   are allowed for the Mattress rule). Otherwise `outside_limits`.
2. **Size.** `volume = length × width × height`; `area = width × length`.
3. **Smaller than or equal to the smallest standard size** → the smallest's price.
4. **Between two standard sizes** (sorted by size):
   - `straight_line`: `p1 + (p2 − p1) × (s − s1) ÷ (s2 − s1)`.
   - `next_size_up`: the price of the next standard size up (`p2`).
5. **Equal to a standard size** → that size's price (both methods).
6. **Bigger than the biggest** → `biggest price × s ÷ biggest size` (both methods).
7. **Rounding**: the result of 4 or 6 is one fraction of integers, rounded once to the nearest
   pound, half up: `floor((2 × numerator + denominator) ÷ (2 × denominator))`, in BigInt.
8. **Which standard sizes**: only variants with the shopper's chosen values of every other option
   (fabric, firmness), with a price and with all the sides the rule needs. The option that holds
   the sizes is told by the sizes themselves (the product's own option with one measurement for
   each value), not by its name, so renaming or translating an option never changes a price.
9. **Two standard sizes that measure the same** count at the lower price. The back office refuses
   them at different regular prices; a sale can still set them apart.

## Worked examples (each one is a test; SC-002)

| Rule | Standard sizes (EGP) | Custom | Result |
|---|---|---|---|
| Sofa | 220×95×80 at 68,000; 260×95×80 at 80,000 | 240×95×80 | 74,000 |
| Sofa | 220×95×80 at 68,000 (only size) | 242×95×80 | 74,800 |
| Sofa | 220×95×80 at 68,000 (only size) | 242×100×85 | 83,658 (83,657.89) |
| Sofa | velvet 220×95×80 at 75,000; velvet 260×95×80 at 87,500 | velvet 240×95×80 | 81,250 |
| Sofa | 220×95×80 at 68,000 | 200×95×80 | 68,000 (smaller keeps) |
| Sofa | 220.5×95×80 at 68,000; 260×95×80 at 80,000 | 240×95×80 | 73,924 (73,924.05; fraction kept) |
| Sofa | any | 129×95×80 | outside_limits |
| Mattress | 160×200 at 20,000; 180×200 at 24,000 | 170×200 | 24,000 |
| Mattress | 180×200 at 24,000 (biggest) | 200×210 | 28,000 |
| Mattress | 120×200 at 15,000; 150×190 at 17,500; 160×200 at 20,000; 180×200 at 24,000 | 130×195 | 17,500 |
| Mattress | any | 69×200 or 301×200 | outside_limits |
| Mattress | any | 70×300 | priced (limits included) |

Percentage sales use the same rounding (D13): `price × (100 − percent) ÷ 100`, half up:
15% off 47,990 → 40,792.

## Refusals before pricing

- The product has no rule, is not published, or the chosen variant is not its own → not found.
- A side the rule needs is missing, or a size is not a whole number → invalid request.

A choice with no standard size to price from (a new fabric whose measurements nobody has typed
yet) is not refused: the answer is `outside_limits`, so the page shows no price and offers WhatsApp
for that fabric only.
