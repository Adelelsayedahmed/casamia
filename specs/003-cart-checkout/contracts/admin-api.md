# Contract: the back office (feature 003)

Admin routes need the admin session, as in 002. Amounts are whole pounds, checked by 002's
whole-pound middleware (research 002 R5), which is extended to these routes. Every page and panel
is shown to Adel as samples before it is built (FR-044); their texts are English, as the rest of
the admin.

## Medusa's own screens, used as they are

- **Orders**: the list with its status filters, and the order page (FR-020).
- **On the order page**: "Capture payment", which records the cash taken on delivery so the order
  shows paid, and "Cancel order" (FR-021).
- **Customers**: the list and customer pages.

## New pages

| Page | Path | Routes |
|---|---|---|
| Delivery fees (phase 2) | `/app/delivery-fees` | `GET /admin/delivery-fees` → the 27 governorates `{ code, nameEn, nameAr, fee: number \| null }`; `POST /admin/delivery-fees` `{ fees: { code, fee: number \| null }[] }` makes or changes the shipping options, and turns off (never deletes) the option of a fee left empty (D18) |
| Codes and offers (phase 4) | `/app/codes-and-offers` | Coupon codes: `GET /admin/coupon-codes` → `{ id, code, kind: "percent" \| "amount", value, endsOn, minOrder, limit, used, status: "active" \| "ended" \| "used_up" }[]`; `POST /admin/coupon-codes` (new); `POST /admin/coupon-codes/:id` (change); `POST /admin/coupon-codes/:id/end`; `DELETE /admin/coupon-codes/:id` (D19). Free-delivery offers: `GET /admin/delivery-offers` → `{ id, name, code \| null, minOrder, governorates: string[], startsOn, endsOn, categoryIds: string[], collectionIds: string[], groupsDeleted, used, status: "scheduled" \| "active" \| "ended" }[]`; `POST /admin/delivery-offers`, `POST /admin/delivery-offers/:id`, `POST /admin/delivery-offers/:id/end`, `DELETE /admin/delivery-offers/:id` (D26). `used` counts the placed orders that used the code or offer, cancelled ones too (FR-032). A code or offer turned off in Medusa's own Promotions page is listed as `ended`. `groupsDeleted` is true when all of an offer's categories and collections were deleted: it then fits no order. Ending an offer that has not started also starts it now |
| Newsletter (phase 6) | `/app/newsletter` | `GET /admin/newsletter?offset&limit` (20 by default, at most 100) → `{ signups: { email, locale, createdAt, unsubscribedAt }[], count, subscribed }`, newest first; `GET /admin/newsletter/export` → a CSV file (`email,language,date`) of the subscribed addresses, oldest first; a cell that starts like a spreadsheet formula gets a `'` first (FR-040) |

## New panels

| Panel | Where | Routes |
|---|---|---|
| Casamia order (phases 2, 3, 4) | Order page | `GET /admin/orders/:id/casamia` → the address parts (D17), the mobile as people read it ("+20 10 1234 5678"), language, custom size lines (measurements and rule), coupon and discount, the free-delivery offer and the fee it waived, the order's status and when it changed, whether it is paid, its total, "to collect on delivery", the waiting cancellation request (only while the order is placed); `POST /admin/orders/:id/mark-delivered` (R16); `POST /admin/cancel-requests/:id/accept` (cancels the order with Medusa's cancel) and `…/decline` (D20) |
| Casamia settings (phase 2) | Store page | `GET`, `POST /admin/casamia-settings` `{ ordersEmail }` (D24) |

## Checks

- Delivery fees: one of the 27 codes; a fee in whole pounds from 0 to 100,000, or `null`.
- Coupon codes: the code is unique and its letters are made upper case; percent 1–100 or an
  amount of at least 1; `endsOn` is a date (`YYYY-MM-DD`, Egypt time) or `null`; `minOrder` and
  `limit` are whole numbers or `null`. Editing a used code can change its end date, minimum and
  limit only, and the limit can't be below its uses.
- Free-delivery offers: a name (for the team, 1–60 characters); every condition optional;
  `minOrder` whole pounds; governorates among the 27 codes; `startsOn` on or before `endsOn`;
  categories and collections that exist; a code unique among codes and offers.
- Mark delivered: only for a placed order that is not cancelled, not while a cancellation
  request waits (answer it first), and not once Medusa's own Fulfill items was used ("This order
  was fulfilled in Medusa: use Mark as delivered on its fulfillment"). It delivers every line at once (partial deliveries come with
  feature 005).
- Accept or decline: only a waiting request, on an order still placed ("This order is already
  delivered" / "This order is cancelled" otherwise: Medusa's own buttons may have delivered or
  cancelled it meanwhile).
