# Contract: the backend's store routes (feature 003)

Called only by the storefront's server (research R2): the same base URL, publishable key and
2.5 s timeout as 001 and 002, with answers checked by zod. Amounts are whole pounds unless marked
"exact". Errors answer `{ code, message }`. `code` is one of the words below, and the storefront
turns it into the page's language. A body of the wrong shape answers `invalid` (the storefront's
mistake, never the shopper's), and a bag that does not exist or was ordered answers `no_bag`
(404), so the storefront starts a new one.

## Medusa routes closed (404, `src/api/middlewares.ts`)

| Route | Why |
|---|---|
| `GET /store/orders/:id` | Answers anyone who knows an order id; the order page uses its key (R8) |
| `POST /store/carts/:id/line-items` | Pieces are added only through `bag-lines` (R3) |
| `POST`, `DELETE /store/carts/:id/promotions` | Codes are applied only through `coupon` (R12) |
| `POST /store/carts/:id/complete` | Orders are placed only through `place`, which checks first (R4, R7) |

## Medusa routes used as they are

- `POST /store/carts`: a new bag, in the Egypt region.
- `GET /store/carts/:id`: not used for showing the bag. `check` answers instead.
- `POST /store/carts/:id`: `email`, `shipping_address` (D17), `locale`.
- On both, a body with `promo_codes` or `metadata` is refused (400 `invalid`): codes go only through
  `coupon`, and the bag's metadata keeps the shopper's code (D27).
- `POST /store/carts/:id/line-items/:line_id`: a new quantity. A middleware allows only whole
  numbers 1–99, and 0 removes the line.
- `DELETE /store/carts/:id/line-items/:line_id`.
- `GET /store/shipping-options?cart_id=` and `POST /store/carts/:id/shipping-methods`: the
  governorate's fee (R5).
- `POST /auth/customer/email-link`, `POST /auth/token/refresh`, `DELETE /auth/session`,
  `POST /store/customers`, `GET /store/customers/me`, and `/store/customers/me/addresses` (with
  metadata, D17): accounts (R10, R13).

## The bag

### `POST /store/carts/:id/bag-lines`

Body:
- `variant_id`
- `quantity` (whole number 1–99, default 1)
- optionally `custom_size: { length_cm, width_cm, height_cm? }`

Answer: `BagView` (below). Errors:
- `quantity`: not a whole number from 1 to 99, or 99 already in the line;
- `not_found`: the variant is not in a published product of the channel;
- `sold_out`;
- `no_rule`: a custom size on a product without a rule;
- `outside_limits`: the measurements are outside the rule (the page offers WhatsApp, as on the
  product page).

A price in the body is ignored.

### `POST /store/carts/:id/check`

No body. It refreshes prices, prices custom sizes again and marks unavailable lines (R4). With a
governorate saved, it sets that governorate's delivery fee, or removes it when there is none
(R5). It runs under the bag's lock. Answer: `BagView`.

```ts
type BagView = {
  id: string
  lines: {
    id: string; productId: string; variantId: string     // variantId: tells the line just added
    handle: string; title: string; thumbnail: string | null
    options: { name: string; value: string }[]          // Size, Fabric… in the asked language
    customSize: { lengthCm: number; widthCm: number; heightCm: number | null } | null
    quantity: number; unitPrice: number; lineTotal: number
    priceChanged: { from: number } | null                // FR-007
    unavailable: "sold_out" | "hidden" | "size_not_allowed" | null   // FR-008
    leadTimeWeeks: number | null                         // made to order: its lead time;
                                                         // null when ready to ship (edge cases)
  }[]
  count: number                                          // sum of quantities: "Bag (n)"
  pieces: number                                         // the lines that can be ordered (FR-008)
  code: string | null                                    // the shopper's one code the bag keeps
                                                         // (D27): a coupon's, or a free-delivery
                                                         // offer's, applied or waiting for its
                                                         // conditions (not waiving the fee yet)
  coupon: { code: string; discount: number } | null
  codeRemoved: { code: string; reason: "unknown" | "ended" | "used_up" | "below_minimum";
                 minOrder: number | null } | null
                                                         // the shopper's code just taken off, and
                                                         // why (spec edge cases); said once
  delivery: { governorate: string; fee: number; waivedBy: string | null } | null
                                                         // null until one is chosen; waivedBy:
                                                         // the free-delivery offer (fee shown crossed out)
  total: number
  vat: number                                            // rounded, for the VAT line
  canPlace: boolean                                      // no unavailable line, details complete
  email: string | null; address: Address | null          // what checkout has saved so far
}
```

### `POST /store/carts/:id/coupon` / `DELETE /store/carts/:id/coupon`

Body: `{ code }`, case ignored. It replaces any code already applied. A free-delivery offer's
code is applied the same way and counts as the one code (FR-048). Answer: `BagView`.

Errors (FR-031):
- `unknown`
- `ended` (also a code turned off in Medusa's own Promotions page)
- `used_up`
- `below_minimum` (with `min_order`)
- `too_many_tries` (429): a bag gets 10 tries in 10 minutes and an address 50 (the first address
  in `X-Forwarded-For`), whatever the code, against guessing codes

The bag does not change when a code is refused.

A free-delivery offer's code whose other conditions the bag does not meet yet (no governorate
chosen, another governorate, a piece outside its groups, below its minimum) is not refused: the bag
keeps it (`code`, D27) and waives the fee once they hold (`delivery.waivedBy`), and stops waiving it
while they don't, keeping the code. Only an offer that ended, was used up or was deleted takes its
code off, with the reason.

## Checkout

### `GET /store/delivery-fees`

The 27 governorates, in the order of 001's list:

```ts
{ code: string; nameEn: string; nameAr: string; fee: number | null }
```

`fee: null` means no fee: not orderable online (FR-011).

### `POST /store/carts/:id/place`

Body: `{ expected_total, locale: "en" | "ar" }`. It works as research R7. Answer:
`{ orderId, number, pageKey }`. The limit counts the first address in `X-Forwarded-For`.

Errors:
- `changed`, with the new `BagView` (409): a price, the coupon, the fee or a line changed
  (FR-014);
- `unavailable`, with the `BagView` (409);
- `details`: a missing or wrong field, with `fields: string[]`;
- `no_delivery`: no fee for that governorate;
- `too_many`: the limit per address was reached.

Before placing, Medusa's own total for the bag must be the bag's: otherwise nothing is placed and
the difference is logged (500). A code whose last use another order took while this one was being
placed answers `changed`, the bag checked again without it (`codeRemoved` `used_up`).

Sent again for a placed cart, it answers the same order (FR-015).

## Orders

### `GET /store/order-pages/:id/:key`

Answer: `OrderView`. A wrong id or key gives `not_found` (404), the same for both (FR-024).

```ts
type OrderView = {
  number: number; placedAt: string; locale: "en" | "ar"
  status: "placed" | "delivered" | "cancelled"
  statusAt: string | null                               // when it was delivered or cancelled
                                                        // (the status line); null while placed
  cancelRequest: { status: "waiting" | "accepted" | "declined"; at: string } | null
                                                        // the latest request; `at` is when it
                                                        // was answered, else when it was asked
  lines: {
    productId: string; handle: string | null; title: string; thumbnail: string | null
    options: { name: string; value: string }[]
    customSize: { lengthCm: number; widthCm: number; heightCm: number | null } | null
    quantity: number; unitPrice: number; lineTotal: number
    leadTimeWeeks: number | null                         // made to order: the weeks, for "what
                                                         // happens next"; null when it was ready
    review: "can_write" | "written" | null              // only on a delivered order
  }[]
  contact: { name: string; mobile: string; email: string }
  address: Address
  pieces: number; coupon: { code: string; discount: number } | null
  deliveryFee: number; deliveryWaived: boolean          // a free-delivery offer waived the fee
  total: number; vat: number                            // vat rounded; the order keeps it exact
  payment: { method: "cash_on_delivery"; paid: boolean; toPay: number }
}
type Address = {
  governorate: string                                   // code, e.g. "eg-alx"
  city: string; street: string; building: string
  floor: string | null; apartment: string | null; landmark: string | null
}
```

### `POST /store/order-pages/:id/:key/cancel-request`

Body: `{ reason? }` (up to 1,000 characters). Answer: `OrderView` (201).

Errors:
- `not_found` (404)
- `delivered`, `cancelled`, `already_waiting` (409)
- `invalid` (400): a reason over 1,000 characters, or not a text

### `POST /store/order-pages/:id/:key/reviews`

Body: `{ product_id, display_name, body, locale }`. Answer: `OrderView` (201).

Both texts are trimmed; written under the order's lock, so one review per piece per order even when
sent twice at once.

Errors:
- `not_found` (404)
- `not_delivered` (409)
- `not_in_order` (400): not one of the order's pieces, or the product was deleted
- `already_reviewed` (409)
- `display_name` (400): 1 to 60 characters; `body` (400): 10 to 2,000 characters.

## Accounts (customer token required, except the first route)

| Route | Body / answer |
|---|---|
| `POST /store/sign-in-links` | `{ email, locale, next?, save? }` → 202, the same for any email; `next` kept only when it is a path on this site, `save` only when it is a product id; `email` for a wrong address, `too_many` past the limits (R10) |
| `GET /store/customers/me/bag` | `{ cartId: string \| null }`: the account's open bag (R11) |
| `POST /store/customers/me/bag/join` | `{ cart_id }` → `{ cartId }`: the device's bag joins the account's (R11) |
| `GET /store/customers/me/orders-all` | The account's orders and the orders placed with its email, newest first: `{ id, number, placedAt, status, total }[]` (FR-034) |
| `GET /store/customers/me/orders/:id` | `OrderView`, if the order is the account's or has its email; else `not_found` |
| `POST /store/customers/me/orders/:id/cancel-request`, `…/reviews` | As the order page's routes |
| `GET /store/customers/me/wishlist` | `{ productId, handle, title, thumbnail, price }[]`, today's prices; hidden or deleted products left out (FR-036) |
| `POST /store/customers/me/wishlist` | `{ product_id }`; saving a saved piece again does nothing |
| `DELETE /store/customers/me/wishlist/:product_id` | Removes it |

## Newsletter

| Route | Body / answer |
|---|---|
| `POST /store/newsletter` | `{ email, locale }` → 200 `{}`, the same for a new or a known email (FR-038); `email` (400) when not an email; `too_many` (429) past 10 an hour from one internet address. A new address, or one unsubscribed before, gets the welcome |
| `POST /store/newsletter/unsubscribe` | `{ email, key }` → 200 `{}`, also when already unsubscribed; `not_found` (404) for a wrong key or address (FR-039) |
