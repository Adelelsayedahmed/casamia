# Contract: what the storefront reads from the backend (feature 002)

Extends `specs/001-store-foundation/contracts/store-api.md`: same base URL, publishable key,
`x-medusa-locale` header (`en-US` / `ar-EG`), 2.5 s timeout for each request, zod validation, and
"while the backend is down, visits do not wait for it". Since the code review of 16 Dec 2026 the
copies are read again in the background, every 4/5 of `CATALOG_CACHE_SECONDS`, so no visit waits
for a read once a language has its first copy. Linked fields (`product_detail`, `custom_size_rule`,
`category_image`) are allowed with Medusa's `allowFields` in `apps/backend/src/api/middlewares.ts`,
as 001 did for category photos.

## Catalogue snapshot (research R3)

`GET /store/products`, pages of 50 (`limit=50`, `offset`, `order=id`) until `count`, with
`region_id` (Egypt, looked up once) for prices and these fields. The choices (variants) are most
of the answer, so they come with only the fields the pages use; the smaller parts come whole,
because the Store API leaves out some fields named one by one (code review of 16 Dec 2026):

```
id,handle,title,material,description,created_at,metadata,collection_id,
*images,*categories,*tags,*options,*options.values,
variants.id,variants.title,variants.length,variants.width,variants.height,
variants.manage_inventory,+variants.inventory_quantity,variants.options.id,*variants.images,
*variants.calculated_price,
product_detail.lead_time_weeks,product_detail.delivery_class,product_detail.care_notes,
custom_size_rule.measure,custom_size_rule.*_min_cm,custom_size_rule.*_max_cm
```

The Store API returns only published products in the key's sales channel. Each product is checked
on its own: one that does not match the shape is left out and logged; the rest are used.

Used shape after validation (one per language):

```ts
type CatalogueProduct = {
  id: string; handle: string; name: string; materialLine: string | null
  description: string | null; careNotes: string | null
  createdAt: string; rank: number | null                  // D11
  photos: { url: string; alt: string; variantIds: string[] }[]   // alt: D8, falls back to name
  categoryIds: string[]; collectionId: string | null
  tags: { id: string; name: string; kind: "colour" | "material" }[]   // D10; other kinds dropped
  options: { id: string; title: string; values: { id: string; value: string; rank: number | null }[] }[]
  variants: {
    id: string; title: string; optionValueIds: string[]
    lengthCm: number | null; widthCm: number | null; heightCm: number | null
    priceEgp: number; regularPriceEgp: number; onSale: boolean   // calculated_price, tax included
    readyToShip: boolean                                          // inventory_quantity > 0
  }[]
  leadTimeWeeks: number | null; deliveryClass: "parcel" | "team"        // D7
  customSize: { measure: "area" | "volume"; limits: {…} } | null         // pricing.md
}
```

A variant without a price is left out; a product left with no variant is left out.

## Fabrics

`GET /store/fabrics` (custom route): the values of the fabric library (D9), the shared option the
store remembers by id, with their photo. Before the seed there is none, and the list is empty.

```ts
type Fabric = { optionValueId: string; name: string; photoUrl: string | null; photoAlt: string }
```

Read with the snapshot and kept with it.

## Collections

`GET /store/collections`, `fields=id,title,handle,metadata,category_image.url,category_image.alt_en,category_image.alt_ar`,
`limit=100`. As planned in 001: hidden ones dropped, sorted by `metadata.rank` (missing → end,
then title). `metadata.home_section === "picked_for_you"` marks Picked for you (D12). Read by the
001 navigation reader, with the same saved copy.

## Custom size price

`POST /store/custom-size-prices`

```json
{ "product_id": "prod_…", "variant_id": "variant_…", "length_cm": 240, "width_cm": 95, "height_cm": 80 }
```

`variant_id` is the shopper's standard choice; its other option values (fabric, firmness) pick
the standard sizes (pricing.md rule 8). A height sent for a rule by area is not used.

The shopper's browser asks the storefront (`POST /api/custom-size-prices`), which asks this route:
the backend's address and key stay on the server.

| Answer | When |
|---|---|
| 200 `{ "status": "priced", "amount": 81250, "currency_code": "egp", "tax_inclusive": true }` | pricing.md |
| 200 `{ "status": "outside_limits" }` | a side outside the rule's limits, or no standard size to price from |
| 400 | missing side, not a whole number, unknown fields |
| 404 | product not published, no rule, variant not the product's |

Never cached by the storefront; timeout 2.5 s → "price cannot be shown right now".

## Looks

`GET /store/looks`:
`{ looks: [{ id, name, photoUrl, photoAlt, categoryId, pins: [{ x, y, productId }] }] }`: the shown
looks that have a photo, in the owner's order, with the name and alt text in the request's language
(falling back to English, and to the look's name) and the room's id, or null. `x` and `y` are whole
numbers 0–1000, from the photo's left and top as it is shown: 16:9, cut from its centre. Several pins
may have one `productId` (a set). The storefront drops pins whose product is not in the snapshot and
looks with no pins left (FR-042). Kept with the same saved-copy rule as the snapshot.

## Reviews

- `GET /store/products/:id/reviews`: approved reviews of a published product, newest first:
  `{ id, display_name, body, locale, created_at }`.
- `GET /store/reviews/homepage`: approved reviews with `on_homepage`, newest first, same fields.

Waiting and rejected reviews are never returned (FR-046, SC-010); nor are those of a product the
shop does not show. Read with the same saved-copy rule as the snapshot, a copy for each product's
list and one for the homepage's.

## Checks (backend integration tests)

- Without the key every route above is refused; with it, only published products appear.
- With `ar-EG`, names, material lines, care notes, option values, fabric and look names are
  Arabic, falling back to English.
- A product priced 68,000 returns `calculated_amount` 68,000, tax inclusive; on a sale list,
  the sale amount with `original_amount` 68,000.
- Every row of pricing.md's examples through the route.
