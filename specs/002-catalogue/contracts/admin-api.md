# Contract: back office additions (feature 002)

Custom admin routes and panels, all behind Medusa's admin login. Data per `data-model.md`
(D7–D16, once approved). Panels are admin SDK widgets; pages are admin UI routes (research R12).
Every route validates its body with zod and answers 400 with a plain message.

## Checks on Medusa's own routes (middlewares)

| Routes | Check | Answer |
|---|---|---|
| `POST /admin/products`, `/admin/products/:id`, `/admin/products/:id/variants*`, `/admin/products/batch` | every `egp` amount is a whole number (R5) | 400 "Prices are whole pounds" |
| `POST /admin/price-lists`, `/admin/price-lists/:id*` | same | same |
| `POST /admin/products/:id` with `status: "published"` | at least one photo, English name, a price on every variant (FR-005) | 400 naming what is missing |
| any save of variants (sizes or prices) of a product with a rule, in a hook of Medusa's own workflows, so bulk edits and imports are covered | the rule's sides still present, one measurement per size, no size clash (data-model validation); a new variant with no sizes typed yet is let through, as Medusa's form has none, and is left out of custom prices | 400 naming the sizes, and nothing saved |

Variant sizes are kept as typed, fractions included (no check). A subscriber on
`product-variant.created` sets `allow_backorder: true` on each new variant; the owner may untick it
(Adel, 16 Dec 2026). A hook of Medusa's own workflow now does it, with `manage_inventory: true`; on a
product sold from stock it sets `allow_backorder: false` instead (Adel, 25 Dec 2026).

## Custom routes

| Route | Body / answer | Notes |
|---|---|---|
| `GET /admin/custom-size-rules` | rules with `product_count` | page "Custom size rules" |
| `POST /admin/custom-size-rules` | name, measure, price method, min/max per side | min ≤ max; height only for volume |
| `POST /admin/custom-size-rules/:id` | same fields | products follow at once; 400 when the rule starts to measure a side one of its products lacks |
| `DELETE /admin/custom-size-rules/:id` | 409 "Used by N products" when in use | |
| `POST /admin/products/:id/custom-size-rule` | `{ rule_id: string \| null }` | 400 naming sizes that lack a side or clash; 400 for a product sold from stock |
| `POST /admin/products/:id/detail` | `sold_as` (`made_to_order` unless given), `lead_time_weeks` (needed when made to order; kept as it was when left out), `delivery_class`, `care_notes` → the record written | D7 panel "Casamia details"; `from_stock` sets every variant's stock settings (data-model.md, State transitions) and is refused (400) with a custom size rule; it reads them with Medusa's own `GET /admin/products/:id?fields=product_detail.*` (code review of 16 Dec 2026) |
| `POST /admin/products/:id/image-texts` | `[{ image_id, alt_en, alt_ar }]` | D8 panel "Photo descriptions" |
| `GET/POST /admin/shop-order` | `{ product_ids: string[] }` → writes `metadata.rank` 0…n | D11 page "Shop order" |
| `POST /admin/price-lists/:id/percent-off` | `{ percent: 1–90, variant_ids: string[] }` → sale prices rounded to the pound, added to the list or replacing its own | D13 panel; variants of any product (the panel lists every product, Adel 16 Dec 2026); unknown ids 400; the list must be a sale; money code, 100% coverage |
| `GET/POST /admin/looks`, `POST/DELETE /admin/looks/:id` | `{ name, name_ar, category_id, hidden, pins: [{ x, y, product_id }] }`, saved together; `category_id` may be null; an unknown product or room is refused | D14 page "Looks" |
| `POST /admin/look-order` | `{ look_ids }`, every look once, first to last | D14 page "Looks" |
| `GET /admin/reviews?status=` , `POST /admin/reviews/:id` | the list: every review, or those of one status, newest first, each with its product and order; the change: `{ status?: approved \| rejected, on_homepage? }`, at least one | D15 page "Reviews"; `on_homepage` only when approved; rejecting takes it off the homepage; a rejected review can be approved again (Adel, 19 Dec 2026); never back to waiting |
| `POST /admin/category-images` (001) | also accepts an option value (fabric), a collection or a look as owner, one of them | D9, D12, D14 photo panel |

Tag kind (D10) uses Medusa's own `POST /admin/product-tags/:id` with `metadata.kind`, from a panel
on the tag page. Collection `home_section`, `rank` and `hidden` use the 001 photo panel and
Medusa's collection routes.

## Panels and pages (each shown to Adel as a sample first, FR-053)

- Product page: "Casamia details" (D7), "Photo descriptions" (D8), "Custom size rule" (pick one
  or none, with the reason when refused).
- Option value page (fabrics): photo panel (D9).
- Collection page: "Photo and homepage", the 001 photo panel with the collection's place and hidden
  switch (D12).
- Tag page: kind (D10).
- Price list page: "% off" (D13).
- Pages in the admin menu: "Custom size rules", "Shop order", "Looks", "Reviews".

## Checks (backend tests)

- Each route: happy path, every 400/404/409 above, and refused without an admin session.
- Each panel: renders, saves, shows the server's message on a refusal (Testing Library, Jest).
