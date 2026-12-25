# Research: Catalogue (feature 002)

Phase 0 of `/speckit-plan`, 2026-12-15. Each item gives the decision, why, and what else was
weighed. Facts about Medusa were read from the installed 2.23.2 packages (`node_modules`), not
from memory. Data structures are proposals until Adel approves `data-model.md` (constitution, Data
Model Decisions).

## R1. Stay on Medusa 2.23.2

- **Decision**: build 002 on 2.23.2, as feature 001 did. The 2.24.1 upgrade (DOMPurify fix) and
  the other deferred updates go in their own PR, before or between phases, never inside a
  feature phase.
- **Rationale**: one change at a time keeps test failures readable.

## R2. Product text and Arabic

- **Decision**: name = `Product.title`, material line = `Product.material`, description =
  `Product.description`. All three are marked `.translatable()` in 2.23.2, so Arabic comes from
  the Translation Module (locale `ar-EG`), as categories do (001 D1). Variant titles, option
  titles and option values are translatable too, so "Velvet" / «قطيفة» needs no new field.
- Custom modules can have translated fields: the Translation Module collects every data model
  with `.translatable()` fields (`DmlEntity.getTranslatableEntities()`), and `query.graph(…,
  { locale })` returns them translated. Care notes (D7), look names (D14) use this; the admin's
  translation editor lists them beside the products.
- **Alternatives**: `metadata.*_ar` keys (no fallback, no editor; rejected in 001 D1).

## R3. One saved copy of the catalogue in the storefront

- **Decision**: extend the 001 reader (research 001 R11, `src/lib/catalog/`) with a **catalogue
  snapshot**: every published product of the Casamia sales channel, per language, read from
  `GET /store/products` in pages of 50 with the fields the pages need (contracts/store-api.md),
  validated with zod, read again in the background every 4 minutes (code review of 16 Dec 2026),
  and kept as the last good copy when a read fails. Every
  listing (`/shop`, a category, a collection, `/sale`, search), every "{n} pieces" count, "Picked
  for you", recently viewed cards and the sitemaps are worked out on the storefront server from
  this copy. The product page reads its product from it too.
- **Rationale**:
  - About 100 products (constitution VI): the whole catalogue is a few hundred kB per language,
    so sorting, filtering and counting in memory is instant (SC-004) and needs no search server.
  - One reader, one fallback: when the backend is down, every page shows the same last good copy
    (FR-050), exactly as categories do since 001.
  - Prices in the copy are the backend's `calculated_price` (tax included, sale applied), so the
    storefront still only shows backend prices (constitution I); sorting by price only orders
    them.
- **Custom size prices are never taken from the copy**: they are asked from the backend each time
  (R7, FR-050).
- **Limit**: past about 500 products, move listing and search to a backend route. Recorded so the
  next feature can check.
- **Alternatives**:
  - A custom backend listing route (`/store/catalogue`) with filters and facets: more code in the
    backend, a second fallback path in the storefront, and no gain at this size.
  - Native `/store/products` per page with `q` and filters: no price sort, no facet counts, and
    `q` searches English only (R4).

## R4. Search in English and Arabic

- **Decision**: search runs over the snapshot (R3). Words and product fields are normalised
  first: lower case; Arabic diacritics and tatweel removed; أ إ آ → ا, ى → ي, ة → ه; Arabic-Indic
  digits → Western. A product matches when every word is found in its name, material line or a
  category name, in the page's language (English fields also match on the Arabic site, so "Nile"
  finds the Nile sofa). Results rank full-name matches first, then name matches, then the rest,
  in the owner's order.
- **Rationale**: Medusa's `q` filter searches the base (English) rows only, not translations.
  ~100 products make a scan instant.
- **Alternatives**: Postgres full-text on the translation table (backend route, Arabic
  dictionaries not shipped by Postgres); a search server (ruled out by constitution VI).

## R5. Whole pounds in the back office

- **Decision**: an admin middleware (`src/api/middlewares.ts`) on every admin route that writes
  prices (products, variants, price lists, the "% off" helper of D13) checks that every `egp`
  amount is a whole number and answers 400 with "Prices are whole pounds" otherwise (FR-003). The
  admin shows the message on the form.
- **Rationale**: one check in front of all price writes; nothing reaches the database with
  piasters.
- **Alternatives**: a workflow hook after the write (the bad price is already saved, then has to
  be rolled back); a check in the storefront (too late).

## R6. VAT 14%, prices include it

- **Decision**: the seed's once-per-database part adds an Egypt tax region with a default 14%
  rate, and marks EGP prices and the Egypt region tax inclusive (Medusa price preferences). No new
  fields (data model review #1, decided 15 Dec 2026).
- **Check**: an integration test asks for a product priced EGP 68,000 and gets
  `calculated_amount` 68,000 with `is_calculated_price_tax_inclusive: true`.

## R7. Custom size prices

- **Decision**: a `custom_size` module (data model approved 15 Dec 2026) with a pure pricing
  function and a store route `POST /store/custom-size-prices` (contracts/store-api.md). The
  route loads the product's rule, its variants with the shopper's other option values (fabric,
  firmness), their current prices (sale prices while a sale is on), checks the sides against the
  rule's limits, and returns the price rounded to the pound, or "outside the limits".
- **Money arithmetic**: all in integers. Custom sizes are whole cm; standard sizes may have
  fractions (Adel, 16 Dec 2026), so every side is first scaled by the same power of ten to a whole
  number, and volumes and areas are integers;
  prices are whole pounds. Each formula is one fraction `numerator / denominator` of integers
  (BigInt), rounded once, half up: `floor((2n + d) / 2d)`. No floating point, so 40,791.50 always
  becomes 40,792 (SC-002).
- **Storefront**: sliders send the size when they stop (or every 250 ms while held); each request
  carries a sequence number and the older answer is dropped (FR-021); failures show "price cannot
  be shown right now" with "Try again".
- **Alternatives**: working out the price in the browser (forbidden by constitution I).

## R8. Sales

- **Decision**: Medusa price lists of type `sale`, with optional start and end, hold each piece's
  own sale price (clarification 2). The Store API's `calculated_price` already returns the sale
  amount, the original amount and `price_list_type: "sale"`, which the card and page show as sale
  price and struck regular price. The sale page lists products with any variant whose calculated
  price comes from a sale list. A "% off" helper (D13) writes rounded sale prices.
- **Rationale**: built into Medusa, with dates and an admin editor.

## R9. Product photos and alt text

- **Decision**: product photos are Medusa's own product images (upload in the admin, files in R2
  through the file module). Variant images (2.23.2 links images to variants) let a fabric show its
  own photos. Alt text per D8. Next.js `<Image>` serves AVIF/WebP at the right size; the first
  photo of a product page has `priority` (LCP, SC-006).
- **Gallery**: a native horizontal scroller with scroll snap, previous/next buttons and arrow
  keys; the larger view is a `<dialog>` with focus kept inside and Escape to close. No gallery
  library.

## R10. Owner's order, collections, Picked for you

- **Facts** (2.23.2): `product_category_product` has no rank, and a product belongs to at most
  one collection (`Product.collection_id`). Module links cannot join two models of the same
  module.
- **Decision**: see D11 and D12 in `data-model.md`.

## R11. Fabric library

- **Facts** (2.23.2): product options can be shared across products (`ProductOption.is_exclusive
  = false`), managed in Settings → Product options, with a page per option value, a metadata
  editor and the widget spot `product_option_value.details.after`. A product links a shared option
  and picks which of its values it offers (`ProductProductOption.values`).
- **Decision**: see D9 in `data-model.md`.

## R12. Admin screens

- **Decision**: custom admin work uses Medusa's admin SDK: widgets on existing pages (product,
  option value, category, collection, price list, tag, store) and three admin pages of our own
  ("Custom size rules", "Looks", "Reviews"), built with `@medusajs/ui` 4.3.2. Ordering lists use
  "Move up" / "Move down" buttons as well as dragging, so keyboard users can reorder. Widgets are
  unit-tested with Testing Library under Jest, as the 001 category photo panel is.
- **Rationale**: the pattern 001 already uses and tests.

## R13. Product page addresses, sitemaps, structured data

- **Decision**: routes per `contracts/routes.md`. `app/sitemap.ts` serves `/sitemap.xml` as an
  index of `/en/sitemap.xml` and `/ar/sitemap.xml`, each listing the homepage, `/shop`, `/sale`,
  every category, shown collection and product, with `alternates.languages`. The product page
  carries JSON-LD `Product` with `offers` (`priceCurrency: EGP`, price, availability `InStock` for
  ready to ship, `BackOrder` otherwise). Staging stays out of search engines (001 R16).

## R14. Recently viewed

- **Decision**: `localStorage` key `casamia:recent` holds up to 8 product ids, newest first,
  written on product page load. The row asks a storefront route handler (`/api/recent`) for those ids and gets
  cards from the snapshot (R3), so hidden or deleted products drop out. Nothing reaches the
  backend; no cookie. With storage blocked, the row is simply absent.

## R15. The custom size controls

- **Decision**: mattress: two native `<input type="range">` (70–300, step 1) with visible values,
  `aria-valuetext` ("160 cm") and logical-direction styling, so Arabic runs right to left. Sofa
  controls: Adel picks from samples in the custom size phase (FR-020).

## R16. Test catalogue

- **Decision**: extend `pnpm --filter backend placeholder-catalogue` with placeholder products
  (photos listed in `design/PHOTO-SOURCES.md`), fabrics, rules, a sale, a look and test reviews,
  for development and browser tests only. Staging gets only what the owner adds (decisions.md,
  12–13 Dec 2026).

## R17. Ready to ship

- **Decision**: variants keep `manage_inventory: true` and `allow_backorder: true` at the
  Workshop location; a hook sets both on every new variant (Adel, 16 Dec 2026; the first since 26
  Dec 2026),
  and the owner may untick it for a one-off piece. The snapshot asks for
  `+variants.inventory_quantity`; above 0 shows "Ready to ship", otherwise the product's lead
  time. Ordering stays possible either way (spec Assumptions).
