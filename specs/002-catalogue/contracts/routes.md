# Contract: storefront routes (feature 002)

Extends `specs/001-store-foundation/contracts/routes.md` (language negotiation, 404s, headers,
noindex on staging, `src/lib/routes.ts` as the one route list). Every page below exists under
`/en` and `/ar`, server-drawn, with its own title ("{name} · Casamia"), description, canonical
address and `hreflang` links (FR-049).

## New pages

| Path | Shows | Not found |
|---|---|---|
| `/{locale}/shop` | every published product | – |
| `/{locale}/shop/{handle}` | a category and its sub-categories' products, links to sub-categories with products (FR-025) | unknown, inactive or internal category → 404 |
| `/{locale}/collections/{handle}` | a shown collection's products | unknown or hidden collection → 404 |
| `/{locale}/sale` | products with an active sale price; empty state when none | – |
| `/{locale}/search?q=` | search results (research R4), best match first; empty or symbol-only `q` → empty state; `q` is cut at 100 characters; `noindex` | – |
| `/api/search?locale=&q=` | route handler, JSON for the header's search panel while typing: `{ total, pieces }`, the first five as cards; not a page, `noindex`, never cached | unknown language → 400; no catalogue to read → 503 |
| `/{locale}/products/{handle}` | the product page | unknown or unpublished → 404 |
| `/{locale}/looks` | every look, in the owner's order, with its pins; empty state when none | – |
| `/api/recent?locale=&ids=` | route handler, JSON cards for recently viewed (research R14), in the order asked, at most 8; not a page, `noindex`, never cached; ids not in the snapshot dropped | unknown language → 400 |
| `/sitemap.xml`, `/en/sitemap.xml`, `/ar/sitemap.xml` | sitemap index and one sitemap per language (research R13) | – |

An address that cannot be read (a garbled `%` in a link) goes to the same address without its `%`,
which is the 404 (`src/proxy.ts`); Next.js itself answers such a page with a bare server error.

`/c/{handle}` is retired: category links become `/{locale}/shop/{handle}` (FR-040). Nothing has
launched, so there are no redirects. `paths.category` in `src/lib/routes.ts` changes, and the new
pages join its built list, so the header's Search and Sale and the homepage's "Shop all" stop
leading to "coming soon".

## Listing query (shop, category, collection, sale, search)

| Parameter | Values | Default |
|---|---|---|
| `q` | the words, on the search page only; kept by every sort, filter and "Show more" link | none |
| `sort` | `owner`, `newest`, `price-asc`, `price-desc` | `owner` (D11); on the search page the best match first, then D11 |
| `price` | `{min}-{max}` in whole pounds, either side may be empty | none |
| `colour`, `material` | tag ids from the page's own filter list (D10), several separated by `,` | none |
| `size` | values of the products' Size option, several separated by `,` | none |
| `ready` | `1` = ready to ship only | none |
| `shown` | how many products are shown: 24, 48, 72… ("Show more" adds 24) | 24 |

Unknown or malformed values are ignored, never an error. Only size values that hold a number are
offered ("One size" is not a size to filter by). The price sorted, filtered and shown on a card is
the product's cheapest choice. Filters combine with AND across kinds and
OR within a kind. A filter value no listed product has is not offered (FR-029). The address keeps
all of them, so Back and shared links give the same list.

## Product page query

| Parameter | Meaning |
|---|---|
| `v` | the chosen variant (size × fabric × other options); unknown → the first variant |
| `l`, `w`, `h` | a custom size in whole cm (with a rule only); the price is asked from the backend, never read from the address |

## Links

- Product cards and look pins → `/{locale}/products/{handle}`.
- "Picked for you" → its collection's page; "Shop all" → `/{locale}/shop`.
- The homepage's looks banner and a product page's "All looks" → `/{locale}/looks`; a pin and its card →
  `/{locale}/products/{handle}`.
- Swatch link → `/{locale}/products/fabric-swatches` when that product is published (D16).
- "Add to bag" → `/{locale}/coming-soon` until feature 003 (FR-036).
- Outside the custom size limits: the footer's WhatsApp number, as a `https://wa.me/` link, with a
  prefilled message naming the product and size.

## Checks

- Unit: the route list, query parsing (each parameter, bad values), canonical and `hreflang`.
- Browser: every page in both languages at 375, 768, 1440 and 2560 px; 404s; Back keeps filters;
  no dead link from any page (001 FR-026 test extended).
