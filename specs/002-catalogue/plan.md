# Implementation Plan: Catalogue

**Branch**: `002-catalogue` (one branch and PR per phase) | **Date**: 2026-12-15 |
**Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-catalogue/spec.md`

## Summary

Put Casamia's products in the shop, in 7 phases (below), on the feature 001 stack:
1. Catalogue data and back office: products in English and Arabic, photos with alt text,
   variants with their own whole-pound prices, the fabric library, VAT 14% included.
2. Shop pages: all pieces, categories (`/shop/…`), collections, sale, sort and filters.
3. The product page.
4. Custom sizes: the Sofa and Mattress rules, priced by the backend.
5. Search and the homepage's real catalogue.
6. Shop the look and recently viewed.
7. Reviews.

The technical approach (`research.md`): Medusa's own models wherever they fit (shared product
options for the fabric library, price lists for sales, tags for colour and material filters), three
small modules (`product_detail`, `look`, `review`) beside the approved `custom_size`, and one saved
copy of the whole published catalogue in the storefront (R3), from which every listing, filter,
count and search is worked out. Only custom size prices are asked from the backend each time.

The data model (`data-model.md`, decisions D7–D16) was approved by Adel on 15 Dec 2026, the
recommended option in each (https://claude.ai/artifact/KaApEdyFWoonwW7WFyY1VM).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict) on Node 24.23.0 LTS, unchanged from 001.

**Primary Dependencies** (all already in the repository; no new package):
- Storefront: Next.js 16.5.1, React 19.3.1, next-intl 4.16.3, Tailwind CSS 4.3.5, zod 4.6.7,
  `@medusajs/js-sdk` 2.23.2.
- Backend: Medusa 2.23.2 (Translation Module, price lists, tax regions, inventory, shared product
  options, admin SDK), `@medusajs/ui` 4.3.2.
- Tooling: pnpm 12.26.0, ESLint 10.16.0, Prettier 3.10.3.
- The Medusa 2.24.1 upgrade and other deferred updates go in their own PR (R1).

**Storage**: PostgreSQL 16 (Medusa, plus the new modules' tables after approval); Cloudflare R2
for product, fabric and look photos (Medusa's file module, as category photos); storefront server
memory for the catalogue snapshot; the shopper's browser `localStorage` for recently viewed.

**Testing**: as 001: Vitest 5.1.2 (storefront, packages), Jest 30.5.2 with Medusa's runners
against Postgres and Redis (backend, admin panels with Testing Library), Playwright 1.65.2 with
`@axe-core/playwright` 4.14.1 in English and Arabic at 375, 768, 1440 and 2560 px.

**Target Platform**: unchanged (linux/arm64 and linux/amd64 containers; current mobile and
desktop browsers).

**Project Type**: web application (Medusa backend with admin, Next.js storefront).

**Performance Goals**: main photo LCP < 2.5 s on a mid-range phone over 4G (SC-006); sort and
filter < 1 s for up to 100 products (SC-004); custom size price < 1 s after the control stops
(SC-003); back-office changes live within 5 minutes (FR-051).

**Constraints**: the backend owns every price (constitution I); prices are whole pounds with VAT
included; RTL with logical properties; no category or collection in code; pages render from the
last saved copy with the backend down; reduced motion; coverage ≥ 99%, 100% on money code, no
workarounds; free-tier server (2 OCPU, 12 GB).

**Scale/Scope**: about 100 products, a few dozen fabrics, two size rules, low traffic. 9 user
stories, 57 functional requirements, 6 new storefront pages, 4 new admin pages, 6 new admin panels.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan complies | Result |
|---|---|---|
| I. Backend owns business rules | Prices shown are the backend's `calculated_price` (VAT, sales) and custom prices come from `POST /store/custom-size-prices`; the storefront only sorts, filters and formats. Percentage sales are worked out in the backend (D13). Whole pounds are enforced on the server (R5). | Pass |
| II. Paid in full, confirmed safely | No checkout or payment in 002. Size rules and rounding follow the money rules exactly (contracts/pricing.md); no custom fabrics. | Pass |
| III. Bilingual and RTL | Every new page under `/en` and `/ar`; product, fabric, care, look and tag texts through the Translation Module; Arabic search normalised (R4); sliders and galleries in logical directions. | Pass |
| IV. Quiet luxury, true to design | Every new page and admin panel is shown to Adel as samples before it is built (FR-053); every new text asked admin-or-code (FR-054); placeholder photos listed in `design/PHOTO-SOURCES.md`. | Pass |
| V. Thoroughly tested | Size-rule pricing, the custom size price workflow, percentage sales and rounding at 100%, every pricing.md example a test; unit, integration, e2e and axe per phase; no exclusions added. | Pass |
| VI. Simple and portable | No new service, package or database; search and listings in memory at ~100 products (limit recorded, R3); photos in R2. | Pass |
| Data Model Decisions | D7–D16 approved by Adel (15 Dec 2026); sizes keep fractions and new variants allow backorder (Adel, 16 Dec 2026). Any change goes back to him before a migration. | Pass |
| Development workflow | One PR per phase, in order; CI gates; stack unchanged. | Pass |

**Post-design re-check (after Phase 1)**: no violations. The design adds three small modules and
links to an approved module; everything else is Medusa's own models, and the storefront stays a
Store API client.

## Project Structure

### Documentation (this feature)

```text
specs/002-catalogue/
├── plan.md              # this file
├── research.md          # Phase 0: decisions R1–R17
├── data-model.md        # Phase 1: data model, decisions D7–D16 (approved 15 Dec 2026)
├── quickstart.md        # Phase 1: run-and-check per phase
├── contracts/
│   ├── routes.md        # new pages, query parameters, links
│   ├── store-api.md     # snapshot fields, fabrics, collections, custom size price, looks, reviews
│   ├── admin-api.md     # admin routes, checks on Medusa's routes, panels and pages
│   └── pricing.md       # the custom size pricing function and its examples (money code)
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks (not created here)
```

### Source Code (repository root)

```text
apps/backend/src/
├── modules/
│   ├── custom-size/           # approved: custom_size_rule, pricing.ts (money, 100%)
│   ├── product-detail/        # D7
│   ├── look/                  # D14: look, look_pin
│   └── review/                # D15
├── lib/money.ts               # rounding, % off, piaster check (money, 100%)
├── links/                     # product↔detail, product→rule, option value/look↔photo,
│                              # look→category, pin→product, review→product/order
├── api/
│   ├── middlewares.ts         # allowFields for linked fields; whole pounds; publish check
│   ├── store/
│   │   ├── custom-size-prices/route.ts
│   │   ├── fabrics/route.ts
│   │   ├── looks/route.ts
│   │   └── products/[id]/reviews/route.ts · reviews/homepage/route.ts
│   └── admin/
│       ├── custom-size-rules/ · products/[id]/{custom-size-rule,detail,image-texts}/
│       ├── shop-order/ · price-lists/[id]/percent-off/ · looks/ · reviews/
│       └── category-images/   # 001, extended to fabrics and looks
├── workflows/                 # custom-size-price and percent-off (money, 100%), seed steps
│                              # (tax region, Fabric option, rules)
├── workflows/hooks/variant-defaults.ts  # new variants allow backorder (Adel, 16 Dec 2026; a subscriber until the code review)
├── admin/
│   ├── widgets/               # product details, photo descriptions, rule picker, fabric photo,
│   │                          # tag kind, percent off
│   └── routes/                # Custom size rules, Shop order, Looks, Reviews
└── scripts/placeholder-catalogue.ts   # extended test catalogue (R16)

apps/storefront/src/
├── app/[locale]/
│   ├── shop/page.tsx · shop/[handle]/page.tsx
│   ├── collections/[handle]/page.tsx · sale/page.tsx · search/page.tsx
│   ├── products/[handle]/page.tsx
│   └── recent/route.ts
├── app/sitemap.ts · app/[locale]/sitemap.ts
├── components/
│   ├── catalogue/             # ProductCard, ProductGrid, Filters, Sort, ShowMore, EmptyState
│   ├── product/               # Gallery, Options, Dimensions, Delivery, PriceBlock, SwatchLink,
│   │                          # AddToBag, CustomSize, Sliders, Reviews
│   ├── layout/                # 001, + SearchBox
│   ├── look/                  # Look, Pin
│   └── recent/                # RecentlyViewed
├── lib/catalog/
│   ├── navigation.ts          # 001, + collections
│   ├── snapshot.ts            # R3: whole catalogue, saved copy
│   ├── listing.ts             # filter, sort, shown, facets, counts
│   ├── search.ts              # R4: normalise and match
│   ├── choice.ts              # chosen variant, dimensions, ready to ship
│   ├── reviews.ts             # approved reviews, saved copy
│   └── custom-size.ts         # calls the price route, drops stale answers
├── lib/recent.ts              # R14: recently viewed ids in the browser
├── lib/seo.ts                 # 001, + productJsonLd (R13)
└── lib/routes.ts              # /shop, /collections, /products, /sale, /search; /c retired
```

**Structure Decision**: the 001 monorepo unchanged. Backend additions follow Medusa's folders
(modules, links, api, workflows, admin); storefront additions sit beside the 001 reader and
components. Tests sit next to the code they cover; browser tests in `apps/storefront/e2e`.

## Phases (one PR each, in order)

Each phase starts with samples for Adel (pages and admin panels it adds) and the admin-or-code
questions for its texts, and ends with the quickstart checks green.

1. **Catalogue data and back office** (US1): data model migrations (D7–D10, D16), VAT
   tax region in the seed, whole-pound and publish checks, the product, photo and fabric panels,
   tag kind, backorder on for new variants, the catalogue snapshot reader and `/store/fabrics`,
   the test catalogue.
2. **Shop pages** (US2): `/shop`, categories under `/shop/` (the `/c/` rename), collections
   (D12) and their photo, `/sale`, cards, sort, filters, "Show more", empty states, the Shop
   order page (D11), "% off" (D13); sub-category links without counts.
3. **Product page** (US3): gallery, options, dimensions, ready to ship or lead time, delivery
   line, care notes, swatch link (D16), "Add to bag" to coming soon, JSON-LD, sitemaps, 404.
4. **Custom sizes** (US4): `custom_size` module and seed rules, the Custom size rules page, the
   product's rule panel and its checks, the price route (contracts/pricing.md), mattress sliders,
   sofa controls from Adel's pick, WhatsApp outside the limits.
5. **Search and homepage** (US5, US6): the search page and header search, "Picked for you" from
   its collection, the homepage's collections, "{n} pieces" counts on homepage cards, menus and
   sub-category links (Adel, 16 Dec 2026, option B).
6. **Shop the look and recently viewed** (US7, US8): the `look` module and Looks page, the looks
   page reached from the homepage, looks on product pages (Adel, 17 Dec 2026), the recently viewed
   row.
7. **Reviews** (US9): the `review` module and Reviews page, the product page list, the homepage
   section from picked reviews.

## Complexity Tracking

None.

## Decided and open

- Decided in the spec (Adel, 15 Dec 2026): each size × fabric has its own price; product types
  are sub-categories; each piece has its own sale amount and the homepage sale advertising stays
  as it is.
- Decided (Adel, 15 Dec 2026): data model D7–D16, the recommended options (`data-model.md`).
- Open, from samples in their phases: every new page and admin panel; the sofa's custom size
  controls (phase 4); the admin-or-code answer for every new text.
