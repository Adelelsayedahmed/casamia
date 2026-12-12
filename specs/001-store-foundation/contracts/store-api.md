# Contract: what the storefront reads from the Medusa Store API

Phases 2 and 5. The storefront talks only to the Store API (constitution I), through
`@medusajs/js-sdk` 2.23.2, server-side only.

## Common

- Base URL: `MEDUSA_BACKEND_URL` (server-side env; never sent to the browser in 001).
- Header `x-publishable-api-key: <MEDUSA_PUBLISHABLE_KEY>` on every call. Without it the backend
  answers 400/401 (FR-009, tested in phase 2).
- Header `x-medusa-locale: en-US` or `ar-EG` (D1). Missing translations come back in
  English.
- Timeout 2.5 s per call; a timeout counts as "backend down" (research R11). While the backend
  is down, visits do not wait for it; one call at a time checks whether it is back.
- Every response is validated with a zod schema; an invalid response counts as a failure.

## Categories

`GET /store/product-categories`

Query: `fields=id,name,handle,description,rank,parent_category_id,metadata,category_image.url,category_image.alt_en,category_image.alt_ar`, `limit=100`, `offset`, `order=id`.
The answer's `count` (every category the Store API shows) is required. The storefront asks for the
next page (`offset` 100, 200, …) until it has `count` categories or a page comes back empty; the
id order keeps the pages from repeating or skipping a category. The 2.5 s limit covers every page
together (review C5, 12 Dec 2026).
Each category is checked on its own: one that does not match the shape below is left out, with the
categories inside it, and logged; the rest are used. An answer whose list or `count` does not match
counts as a failure.
One flat list of every category the Store API shows (phase 5): the storefront builds the tree from
`parent_category_id` and sorts by `rank` at each level; it does not trust response order. A
category whose parent is missing (hidden or deleted in the admin) is left out with it, at any
depth. The photo fields come from the `category_media` link (D2); Medusa's Store API answers only
fields a route allows and drops others without an error, so `apps/backend/src/api/middlewares.ts`
allows these three with Medusa's `allowFields` (mounted without `methods`, so it runs before
Medusa's own field check).

The Store API returns only active, non-internal categories, which gives FR-009's "active
categories".

Used shape after validation:

```ts
type NavCategory = {
  id: string
  handle: string
  name: string                 // in the requested locale, falls back to English
  caption: string | null       // description (D3)
  imageUrl: string | null      // D2
  imageAlt: string             // D2 alt text in the requested locale; without one, the name (FR-037)
  homeSection: HomeSectionKey | null   // D3; unknown values → null
  rank: number
  productCount: number         // 0 until feature 002 adds products; the card shows "N pieces" only when > 0
  children: NavCategory[]      // rooms inside Furniture (D5)
}
```

`productCount` is 0 in feature 001 and nothing is fetched for it: before products exist every
count is 0. Feature 002 fills it, with one request for all categories (Adel, 11 Dec 2026).

## Collections (from feature 002)

Not read in feature 001 (Adel, 11 Dec 2026): no approved design shows collections yet, and their
first use, Picked for you, needs products. The planned read, for feature 002:
`GET /store/collections`, query `fields=id,title,handle,metadata`, `limit=100`. The storefront
drops collections with `metadata.hidden === true` and sorts by `metadata.rank` (missing → end,
then by title) (D3).

## Phase 2 check (integration test, backend side)

With the publishable key, `GET /store/product-categories` returns the 5 groups in rank order,
with the 5 rooms as children of `furniture` when `include_descendants_tree=true`. With
`x-medusa-locale: ar-EG` the names are Arabic (D1). Without the key the request is
refused.
