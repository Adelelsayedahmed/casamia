---
description: "Task list for feature 002 – Catalogue"
---

# Tasks: Catalogue

**Input**: Design documents from `specs/002-catalogue/` (plan.md, spec.md, research.md,
data-model.md, contracts/, quickstart.md)

**Prerequisites**: plan.md, spec.md, research.md, data-model.md (approved 15 Dec 2026),
contracts/

**Tests**: REQUIRED. The spec (FR-056, FR-057) and constitution V require tests in the same PR,
written with or before the code. In each story, test tasks come first and must fail before the
code they cover exists. Coverage ≥ 99% per workspace, 100% on money code
(`apps/backend/src/lib/money.ts`, `apps/backend/src/modules/custom-size/pricing.ts`, the "% off"
and custom size price workflows). No skipped, weakened or mocked-away tests, no coverage exclusions. When a test cannot
pass honestly, stop and ask Adel.

**Organization**: tasks are grouped by user story. Each story is delivered by one of the 7 pull
requests in plan.md "Phases".

## How the task sections map to delivery phases (one PR each)

`/speckit-implement Phase N only` means delivery phase N of plan.md. Do exactly these sections,
then stop, commit, push and open the PR:

| Delivery phase (PR) | Task sections | Task IDs |
|---|---|---|
| 1. US1 data and back office | Phase 1 Setup, Phase 2 Foundational, Phase 3 US1 | T001–T033 |
| 2. US2 shop pages | Phase 4 US2 | T034–T056 |
| 3. US3 product page | Phase 5 US3 | T057–T071 |
| 4. US4 custom sizes | Phase 6 US4 | T072–T094 |
| 5. US5 + US6 search and homepage | Phase 7 US5, Phase 8 US6 | T095–T110 |
| 6. US7 + US8 looks and recently viewed | Phase 9 US7, Phase 10 US8 | T111–T128 |
| 7. US9 reviews + polish | Phase 11 US9, Phase 12 Polish | T129–T144 |

Every PR also: shows Adel the samples before building any page or admin panel it adds (⏸);
asks admin-or-code for every new text and records it in `docs/content-model.md`; lists new
placeholder photos in `design/PHOTO-SOURCES.md`; lists any improvement over the approved design
for Adel; passes CI with no skipped tests.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story (US1 … US9 from spec.md)
- **⏸ Adel**: a gate. Show Adel the options (a samples page link) and wait for his pick before
  the tasks after it.

## Path conventions

Monorepo per plan.md: `apps/backend/`, `apps/storefront/`, `packages/*`. Backend unit tests are
`*.unit.spec.ts` beside the code, module tests `__tests__/service.spec.ts`, HTTP integration tests
in `apps/backend/integration-tests/http/`. Storefront tests are `*.test.ts(x)` beside the code,
browser tests in `apps/storefront/e2e/`.

---

## Phase 1: Setup (shared infrastructure) · PR 1

**Purpose**: coverage rules and documents for the feature.

- [X] T001 Add per-file 100% coverage thresholds in `apps/backend/jest.config.mjs` for `src/lib/money.ts`, `src/modules/custom-size/pricing.ts`, `src/workflows/percent-off/` and `src/workflows/custom-size-price/` (constitution V), as `apps/storefront/vitest.config.ts` does for `src/lib/format/price.ts`; keep the 99% global thresholds and add no exclusions. Done for `money.ts`; Jest fails a run on a listed path that does not exist yet, so T055, T086 and T089 add the other three with their files
- [X] T002 [P] Add a "Feature 002" part to `docs/content-model.md` (empty table with the same columns) and to `design/PHOTO-SOURCES.md` (heading for the test catalogue photos)
- [X] T003 [P] Add the owner's guide `apps/backend/src/admin/README.md` section "Catalogue": the Fabric option in Settings → Product options (data-model.md D9), colour and material tags (D10), the `fabric-swatches` product (D16); extended as later phases add pages

---

## Phase 2: Foundational (blocking prerequisites) · PR 1

**Purpose**: the money helper every price uses, and VAT.

**⚠️ CRITICAL**: no user story work starts before this phase is done.

- [X] T004 [P] Unit test `apps/backend/src/lib/__tests__/money.unit.spec.ts`: `roundFraction(numerator, denominator)` rounds half up once with BigInt (83,657.89 → 83,658; 40,791.50 → 40,792; 74,000 exact; 1/2 → 1; 0 → 0); refuses a zero or negative denominator, negative values and non-integers; `percentOff(47990, 15)` → 40,792, `percentOff(x, 0)` refused, `percentOff(x, 91)` refused; `piasterAmounts(body)` lists every EGP amount with piasters in a product, variant or price list body (nested `prices` included) and none for whole amounts (contracts/pricing.md "Rounding", research R5, R7)
- [X] T005 Implement `apps/backend/src/lib/money.ts` (`roundFraction`, `percentOff`, `piasterAmounts`) to pass T004 (100% coverage)
- [X] T006 [P] Integration test `apps/backend/integration-tests/http/tax.spec.ts`: after the seed, region Egypt has a tax region with default rate 14%, EGP prices and the region are tax inclusive, and a product priced 68,000 returns `calculated_amount` 68,000 with `is_calculated_price_tax_inclusive: true` (research R6, FR-004); a second seed run adds nothing
- [X] T007 Add `apps/backend/src/workflows/seed/ensure-tax-region.ts` (Egypt, 14%, tax-inclusive price preferences for `egp` and the region) and call it in `apps/backend/src/scripts/seed.ts` after the region. Done as: added when the store has no Egypt tax region, then left as the owner keeps it; a once-per-database step would never reach staging, seeded in feature 001

**Checkpoint**: money helper at 100%, VAT in place.

---

## Phase 3: User Story 1 - The owner puts products in the shop (Priority: P1) 🎯 MVP · PR 1

**Goal**: products with English and Arabic text, photos with alt text, variants with whole-pound
prices, the fabric library, lead time, delivery class and colour/material tags (FR-001 to FR-008).

**Independent Test**: quickstart Phase 1: create a sofa with 2 sizes × 3 fabrics in the admin;
the Store API returns it in both languages with prices tax inclusive; a price with piasters and a
publish without a photo are refused.

### Gates

- [X] T008 [US1] ⏸ Adel: samples of the admin panels "Casamia details" (data-model.md D7), "Photo descriptions" (D8), the fabric photo panel on an option value (D9) and the tag kind picker (D10); record his picks in `apps/backend/src/admin/README.md`
- [X] T009 [US1] ⏸ Adel: pick the test catalogue's product photos from 2–5 real photos per kind (CLAUDE.md "Design research and photos"); list them in `design/PHOTO-SOURCES.md`

### Tests for User Story 1 ⚠️ write first

- [X] T010 [P] [US1] Module test `apps/backend/src/modules/product-detail/__tests__/service.spec.ts`: create, read, update a detail; refuses `product_detail.lead_time_weeks` outside 0–52 or not whole and `product_detail.delivery_class` other than `parcel` / `team`; `product_detail.delivery_class` defaults to `team`; `product_detail.care_notes` may be empty (data-model.md D7)
- [X] T011 [P] [US1] Integration test `apps/backend/integration-tests/http/admin-product-detail.spec.ts`: `GET/POST /admin/products/:id/detail` per contracts/admin-api.md; 400 messages for bad values; refused without an admin session; deleting the product removes its detail (one-to-one link)
- [X] T012 [P] [US1] Integration test `apps/backend/integration-tests/http/admin-image-texts.spec.ts`: `POST /admin/products/:id/image-texts` writes data-model.md `ProductImage.metadata.alt_en` and `ProductImage.metadata.alt_ar`; refuses an image of another product; empty strings clear them
- [X] T013 [P] [US1] Integration test `apps/backend/integration-tests/http/admin-prices.spec.ts`: creating or editing a product, variant or price list with an EGP amount of 68,000.50 answers 400 "Prices are whole pounds" and saves nothing; whole amounts save (research R5, FR-003)
- [X] T014 [P] [US1] Integration test `apps/backend/integration-tests/http/admin-publish.spec.ts`: publishing (data-model.md `Product.status` → `published`) without a photo, without an English name or with a variant without a price answers 400 naming what is missing; drafts save freely (FR-005)
- [X] T015 [P] [US1] Integration test `apps/backend/integration-tests/http/fabric-library.spec.ts`: the seed creates the shared option "Fabric" once (data-model.md D9, `ProductOption.is_exclusive` false); two products link it with different values; a value's photo is set through `POST /admin/category-images` with the option value as owner and removed with the value; `GET /store/fabrics` returns `{ optionValueId, name, photoUrl, photoAlt }` in `en-US` and `ar-EG` (contracts/store-api.md "Fabrics")
- [X] T016 [P] [US1] Integration test `apps/backend/integration-tests/http/store-products.spec.ts`: with the key and `region_id`, `GET /store/products` with the snapshot fields of contracts/store-api.md returns `product_detail.*`, image metadata, tags with `metadata.kind`, variant sizes, `inventory_quantity` and `calculated_price`; drafts are absent; `ar-EG` returns Arabic `Product.title`, `Product.material`, `Product.description`, `product_detail.care_notes` and option values, falling back to English; a variant of 220.5 cm comes back as 220.5 (data-model.md validation rules); a sale price list not started yet (`starts_at` ahead) or ended (`ends_at` passed) leaves `calculated_amount` at the regular price (data-model.md "Sale price" state transitions)
- [X] T017 [P] [US1] Integration test `apps/backend/integration-tests/http/variant-defaults.spec.ts`: a choice created in the admin (with its product or on its own) gets data-model.md `ProductVariant.allow_backorder` true; the owner can then set it to false and it stays false (Adel, 16 Dec 2026)
- [X] T018 [P] [US1] Widget tests `apps/backend/src/admin/widgets/__tests__/product-detail.unit.spec.tsx`, `photo-descriptions.unit.spec.tsx`, `fabric-photo.unit.spec.tsx`, `tag-kind.unit.spec.tsx`: each renders, saves through its route, shows the server's message on a refusal (Testing Library under Jest, as `category-image.unit.spec.tsx`)
- [X] T019 [P] [US1] Unit test `apps/storefront/src/lib/catalog/snapshot.test.ts`: reads every page of 50 until `count`; builds `CatalogueProduct` (contracts/store-api.md); drops one bad product and logs it; alt falls back to the name; a variant without a price is dropped; fresh for 5 minutes, then refetch; on failure serves the last good copy, with none returns "unavailable"; one check at a time while down; per language (research R3, data-model.md "Catalogue snapshot" state transitions)
- [X] T020 [P] [US1] Placeholder catalogue test `apps/backend/src/scripts/seed-data/__tests__/placeholder-catalogue.unit.spec.ts` (extend): every product has a photo, English and Arabic names, whole-pound prices, sizes in cm, lead time and delivery class; every photo is listed in `design/PHOTO-SOURCES.md`
- [X] T021 [P] [US1] Integration test `apps/backend/integration-tests/http/placeholder-catalogue.spec.ts` (extend): the script adds the test products, fabrics, tags, a sale price list and details; a second run adds nothing (research R16)

### Implementation for User Story 1

- [X] T022 [P] [US1] Create the module `apps/backend/src/modules/product-detail/` (`models/product-detail.ts` with `id` prefix `pdet` and data-model.md `product_detail.lead_time_weeks`, `product_detail.delivery_class`, `product_detail.care_notes` (`.translatable()`), `service.ts`, `index.ts`), register it in `apps/backend/src/config/modules.ts`, and generate its migration with `medusa db:generate`
- [X] T023 [P] [US1] Create the link `apps/backend/src/links/product-detail.ts` (product ↔ product_detail, one to one, `deleteCascade`) and the link from `category_media`'s image to `ProductOptionValue` in `apps/backend/src/links/category-image.ts` (data-model.md D9; removed with the value), then `medusa db:migrate` in tests. Done as: the fabric photo link is its own file, `apps/backend/src/links/fabric-image.ts` (one link per file, as Medusa expects); Medusa's value delete leaves links in place, so `apps/backend/src/subscribers/fabric-photo.ts` removes the photo, its link and its file with the value
- [X] T024 [US1] Add the routes `apps/backend/src/api/admin/products/[id]/detail/route.ts` and `validators.ts`, and `apps/backend/src/api/admin/products/[id]/image-texts/route.ts` and `validators.ts`, which writes data-model.md `ProductImage.metadata.alt_en` and `ProductImage.metadata.alt_ar` (contracts/admin-api.md)
- [X] T025 [US1] Extend `apps/backend/src/api/admin/category-images/` to accept a product option value as owner (data-model.md D9)
- [X] T026 [US1] Add to `apps/backend/src/api/middlewares.ts`: the whole-pounds check (using `piasterAmounts` from `src/lib/money.ts`) on the admin price-writing routes, the publish check (data-model.md `Product.status` → `published`, FR-005), and `allowFields` on `/store/products` for `product_detail.*` (the custom size fields come in US4)
- [X] T027 [P] [US1] Add `apps/backend/src/api/store/fabrics/route.ts` (values of the shared Fabric option with photo, translated with `query.graph(…, { locale })`, research R2)
- [X] T028 [P] [US1] Add `apps/backend/src/workflows/seed/ensure-fabric-option.ts` (shared option "Fabric", no values, data-model.md `ProductOption.is_exclusive` false) to the once-per-database part of `apps/backend/src/scripts/seed.ts`. Done as: added when the store has no shared option of that name, like VAT in T007, so a store seeded in feature 001 (staging) gets it too; the name is in `apps/backend/src/lib/fabric-option.ts` so the admin panel can use it
- [X] T029 [P] [US1] Implement the widgets `apps/backend/src/admin/widgets/product-detail.tsx` (`product.details.side.after`), `photo-descriptions.tsx` (`product.details.after`, edits data-model.md `ProductImage.metadata.alt_en` and `ProductImage.metadata.alt_ar`), `fabric-photo.tsx` (`product_option_value.details.after`), `tag-kind.tsx` (`product_tag.details.after`, writes data-model.md `ProductTag.metadata.kind` = `colour` | `material`) per Adel's picks in the gate above. Done as: the panels share `apps/backend/src/admin/lib/request.ts` and `photo.ts` with the category photo panel; Medusa has no zone directly under Media, so Photo descriptions sits at the end of the main column
- [X] T030 [P] [US1] Add the subscriber `apps/backend/src/subscribers/variant-defaults.ts` (event `product-variant.created`) that sets data-model.md `ProductVariant.allow_backorder` to true on each new choice; say in `apps/backend/src/admin/README.md` to untick it for a one-off piece — Since the code review of 16 Dec 2026, a workflow hook, `apps/backend/src/workflows/hooks/variant-defaults.ts`: one update for all the choices of a request
- [X] T031 [US1] Implement `apps/storefront/src/lib/catalog/snapshot.ts` and its zod schema in `apps/storefront/src/lib/catalog/schema.ts` (fields and `CatalogueProduct` from contracts/store-api.md; `ProductVariant.length`, `ProductVariant.width`, `ProductVariant.height` read in cm with fractions kept; `ProductTag.metadata.kind` other than colour/material dropped; `inventory_quantity` for "Ready to ship" exists only where data-model.md `ProductVariant.manage_inventory` is true, Medusa's default, and without it the lead time shows), reusing the saved-copy logic of `navigation.ts` (research R3). Done as: the saved-copy rule moved to `apps/storefront/src/lib/catalog/saved-copy.ts`, used by both readers; prices are read in the region whose currency is EGP, looked up with each read
- [X] T032 [US1] Extend `apps/backend/src/scripts/placeholder-catalogue.ts` and `apps/backend/src/scripts/seed-data/placeholder-catalogue.ts` with the test catalogue (research R16): about 30 products across the rooms and groups, sofas with 2 sizes × 3 fabrics, a mattress with the four sizes of contracts/pricing.md, tags, details, image alt texts, one sale price list, the `fabric-swatches` product with the Fabric option (D16); Adel's picked photos in `apps/backend/src/scripts/seed-data/photos/`. Done as: the test catalogue's data is in its own file, `apps/backend/src/scripts/seed-data/placeholder-products.ts` (32 products, 3 fabrics, 20 tags, a 15% sale); a fabric, tag, product or the sale is added only when none of that name or handle exists
- [X] T033 [US1] Run `specs/002-catalogue/quickstart.md` Phase 1 by hand in the admin (owner flow of SC-001: a sofa with 2 sizes, 3 fabrics, Arabic text and 4 photos in under 15 minutes) and note the time in the PR — Done as: Adel added a sofa on the local back office in under 5 minutes (16 Dec 2026); he found many of Medusa's own fields unfamiliar (follow-up: which fields to fill and which cards to hide)

**Checkpoint**: PR 1 complete. The owner can put products in the shop; the Store API serves them
in both languages; the storefront holds a saved copy of the catalogue.

---

## Phase 4: User Story 2 - A shopper browses a category, collection or the sale (Priority: P1) · PR 2

**Goal**: `/shop`, category, collection and sale pages with cards, sort, filters, "Show more",
the shop order and "% off" (FR-010, FR-025 to FR-032, FR-040).

**Independent Test**: quickstart Phase 2.

### Gates

- [X] T034 [US2] ⏸ Adel: samples of the listing page (head row, sub-category links, card, sort, filters on phone and desktop, "Show more", empty states) following the homepage's grammar; record his picks in `docs/homepage-design.md` — Done: photo band (B; All pieces and Sale reuse the hero and sale banner photos), Filter button and panel (A), card as Picked for you (A), outlined Show more (B) (16 Dec 2026, https://claude.ai/artifact/Pi3Nrw3kpPbsbJbHeUrVUq)
- [X] T035 [US2] ⏸ Adel: samples of the admin "Shop order" page (data-model.md D11) and the "% off" panel (D13); record his picks in `apps/backend/src/admin/README.md` — Done: Shop order as a list (A); "% off" chooses its pieces itself (A), since Medusa adds a piece to a price list only once a price is typed for it
- [X] T036 [US2] ⏸ Adel: admin-or-code for every new text on these pages (sort and filter names, "Show more", empty messages, sale labels); record in `docs/content-model.md` — Done: all in code (A), the Sale page titled Sale

### Tests for User Story 2 ⚠️ write first

- [X] T037 [P] [US2] Unit test `apps/storefront/src/lib/catalog/listing.test.ts`: products of a category and its sub-categories once; collection, sale (any variant with an active sale price, `onSale` of contracts/store-api.md; one not started or already ended is left out) and all-pieces sets; sort `owner` by data-model.md `Product.metadata.rank` (missing → end, newest first), `newest`, `price-asc`, `price-desc` (cheapest variant); filters per contracts/routes.md "Listing query" (AND across kinds, OR within, price range inclusive, ready to ship); facets only offer values some listed product has; `shown` 24, 48…; the address read and written for every parameter (unknown or malformed values ignored); SC-004 cases, including 100 generated products sorted and filtered well within 1 s
- [X] T038 [P] [US2] Unit test `apps/storefront/src/lib/routes.test.ts` (extend): `paths.category` → `/shop/<handle>`; `/shop`, `/sale`, `/collections/<handle>` built; no `/c/` link anywhere (FR-040)
- [X] T039 [P] [US2] Component tests `apps/storefront/src/components/catalogue/ProductCard.test.tsx`, `ProductGrid.test.tsx`, `Filters.test.tsx`, `Sort.test.tsx`, `ShowMore.test.tsx`, `EmptyState.test.tsx`: card shows first photo with alt, name, material line, price "EGP 68,000" / "68,000 ج.م", sale price with struck regular price; filters and sort change the address; keyboard use; long names wrap
- [X] T040 [P] [US2] Page tests `apps/storefront/src/app/[locale]/shop/page.test.tsx`, `shop/[handle]/page.test.tsx`, `collections/[handle]/page.test.tsx`, `sale/page.test.tsx`: content, sub-category links (no counts until US6), 404 for unknown, inactive or hidden; title, description, canonical and `hreflang`; saved copy when the backend is down; error page with none (FR-050)
- [X] T041 [P] [US2] Unit test `apps/storefront/src/lib/catalog/navigation.test.ts` (extend): collections read per contracts/store-api.md "Collections": hidden dropped (`ProductCollection.metadata.hidden`), sorted by `ProductCollection.metadata.rank`, photo from the link
- [X] T042 [P] [US2] Integration test `apps/backend/integration-tests/http/admin-shop-order.spec.ts`: `GET/POST /admin/shop-order` writes data-model.md `Product.metadata.rank` 0…n in the given order; unknown ids refused; products not sent keep no rank (go to the end)
- [X] T043 [P] [US2] Unit test `apps/backend/src/workflows/percent-off/__tests__/percent-off.unit.spec.ts` and integration test `apps/backend/integration-tests/http/admin-percent-off.spec.ts`: 15% of 47,990 → 40,792 in the price list; every chosen variant; percent outside 1–90 refused; unknown variants refused (any product's variants may be chosen and are added to the list: T035 option A); data-model.md `PriceList.type` must be `sale` (D13, 100% coverage)
- [X] T044 [P] [US2] Integration test `apps/backend/integration-tests/http/store-collections.spec.ts`: `GET /store/collections` returns the photo fields through `allowFields` (category_media link to `ProductCollection`, 001 D2)
- [X] T045 [P] [US2] Widget and page tests `apps/backend/src/admin/routes/__tests__/shop-order.unit.spec.tsx` and `apps/backend/src/admin/widgets/__tests__/percent-off.unit.spec.tsx`: list, drag and Move up/down by keyboard, save; percent input, server message shown
- [X] T046 [P] [US2] Playwright `apps/storefront/e2e/listing.spec.ts`: `/en/shop`, `/en/shop/living`, `/ar/shop/living`, a collection and `/en/sale` at 375, 768, 1440, 2560 px; sort and filter, Back restores list and address; "Show more"; empty filter result with "Clear filters"; no sideways scroll; axe no serious or critical issues; on `/en/shop` (the whole test catalogue, about 30 products; 100 are covered in T037) a sort or filter shows the new list within 1 s (measure first; the limit is the spec's) (SC-004, SC-007, SC-008)
- [X] T047 [P] [US2] Playwright `apps/storefront/e2e/links.spec.ts` (extend): follows every link of the new pages; none dead, none to `/c/`; every published product is reached from the homepage in at most 3 clicks (SC-011)

### Implementation for User Story 2

- [X] T048 [US2] Change `apps/storefront/src/lib/routes.ts`: `paths.category` → `/shop/<handle>`, add `collection(handle)`, mark `/shop`, `/sale` and the category and collection pages built (contracts/routes.md); update every caller and the 001 tests that named `/c/`
- [X] T049 [P] [US2] Implement `apps/storefront/src/lib/catalog/listing.ts` (research R3, contracts/routes.md "Listing query")
- [X] T050 [US2] Extend `apps/storefront/src/lib/catalog/navigation.ts` and `schema.ts` with collections (contracts/store-api.md "Collections": drops data-model.md `ProductCollection.metadata.hidden`, orders by `ProductCollection.metadata.rank`), and add `allowFields` for the collection photo on `/store/collections` in `apps/backend/src/api/middlewares.ts`; switch on the `category_media` link to `ProductCollection` in `apps/backend/src/links/category-image.ts`
- [X] T051 [P] [US2] Implement `apps/storefront/src/components/catalogue/ProductCard.tsx`, `ProductGrid.tsx`, `Filters.tsx`, `Sort.tsx`, `ShowMore.tsx`, `EmptyState.tsx` per Adel's picks (logical properties only, reduced motion)
- [X] T052 [US2] Create the pages `apps/storefront/src/app/[locale]/shop/page.tsx`, `shop/[handle]/page.tsx`, `collections/[handle]/page.tsx`, `sale/page.tsx` with `generateMetadata` (FR-049) and per-request rendering from the snapshot
- [X] T053 [P] [US2] Add the messages of these pages to `apps/storefront/src/messages/en.json` and `ar.json` (Arabic drafted for Adel's review)
- [X] T054 [P] [US2] Add `apps/backend/src/api/admin/shop-order/route.ts` and `validators.ts`, and the admin page `apps/backend/src/admin/routes/shop-order/page.tsx`, writing data-model.md `Product.metadata.rank` (D11, research R12)
- [X] T055 [P] [US2] Add `apps/backend/src/workflows/percent-off/` (uses `percentOff` from `src/lib/money.ts`), `apps/backend/src/api/admin/price-lists/[id]/percent-off/route.ts` with `validators.ts`, and the widget `apps/backend/src/admin/widgets/percent-off.tsx` (`price_list.details.after`), only for data-model.md `PriceList.type` `sale` (D13); add its 100% threshold `./src/workflows/percent-off/` to `apps/backend/jest.config.mjs` (T001)
- [X] T056 [US2] ⏸ Adel: review the pages on the review site (:3200) at phone and 2560 px in both languages; apply his changes and list them in `docs/homepage-design.md` — Done (16 Dec 2026): pages open with a full photo, Storage beside the rooms, pieces like a magazine on one solid background, menus with whole pieces; PR merged with his OK

**Checkpoint**: PR 2 complete. Shoppers browse every category, collection and the sale.

---

## Phase 5: User Story 3 - A shopper studies a piece on its page (Priority: P1) · PR 3

**Goal**: the product page (FR-033 to FR-036), with structured data and sitemaps (FR-049).

**Independent Test**: quickstart Phase 3.

### Gates

- [X] T057 [US3] ⏸ Adel: samples of the product page (gallery and larger view, option pickers with fabric photos, price with "VAT included", dimensions, ready to ship or lead time, delivery line, description and care notes, swatch link, the place for "Add to bag") at phone and desktop; record in `docs/homepage-design.md` — Done: one large photo with small ones beside (B) (17 Dec 2026, https://claude.ai/artifact/JpacXLCJU4wpnxihAE7Fjx)
- [X] T058 [US3] ⏸ Adel: admin-or-code for every new text (delivery lines per class, "VAT included", "Ready to ship", "Made to order in {n} weeks", swatch link, "Add to bag"); record in `docs/content-model.md` — Done: all in code (A) (17 Dec 2026)

### Tests for User Story 3 ⚠️ write first

- [X] T059 [P] [US3] Unit test `apps/storefront/src/lib/catalog/choice.test.ts`: the chosen variant from `v` (unknown → first); option values available for the other picks; dimensions from data-model.md `ProductVariant.length`, `ProductVariant.width`, `ProductVariant.height`, fractions kept (220.5 stays 220.5); ready to ship when `inventory_quantity` > 0, else `product_detail.lead_time_weeks`; a single-variant product needs no pickers — Done: none or an unknown `v` opens the cheapest choice, whose price the cards show, not the first in the list
- [X] T060 [P] [US3] Component tests `apps/storefront/src/components/product/Gallery.test.tsx` (larger view in a dialog, arrows, Escape, focus returns, swipe scroller, reduced motion), `Options.test.tsx` (fabric photo and name, address keeps `v`), `Dimensions.test.tsx` ("220.5 × 95 × 80 cm" in English and Arabic, Western digits), `Delivery.test.tsx` (line per data-model.md `product_detail.delivery_class`), `PriceBlock.test.tsx` (price, sale, "VAT included"), `SwatchLink.test.tsx` (shown only when `fabric-swatches` is published, D16), `AddToBag.test.tsx` (→ coming soon) — Done: the small parts share `details.test.tsx`; the pick and the address are in `ProductView.test.tsx`; Escape and the focus are the browser's own dialog, checked in `e2e/product.spec.ts`
- [X] T061 [P] [US3] Unit test `apps/storefront/src/lib/seo.test.ts`: `productJsonLd` builds JSON-LD `Product` with name, image, `offers` (EGP, price, `InStock` / `BackOrder`) (research R13)
- [X] T062 [P] [US3] Unit test `apps/storefront/src/app/sitemap.test.ts` and `apps/storefront/src/app/[locale]/sitemap.test.ts`: index of two sitemaps; each lists home, `/shop`, `/sale`, categories, shown collections and published products with `alternates.languages`; nothing hidden (SC-009, SC-010) — Done: `apps/storefront/src/app/sitemap.xml/route.test.ts` and `apps/storefront/src/app/[locale]/sitemap.xml/route.test.ts`
- [X] T063 [P] [US3] Page test `apps/storefront/src/app/[locale]/products/[handle]/page.test.tsx`: content in both languages, 404 for unknown or unpublished, metadata and canonical, the first photo has `priority`; backend down: the last saved copy, and with none the friendly error page with "Try again" (FR-050)
- [X] T064 [P] [US3] Playwright `apps/storefront/e2e/product.spec.ts`: pick size and fabric (price, dimensions, photo follow; the address keeps `v`; a shared link opens the same choice); gallery by mouse, touch and keyboard; "Add to bag" → coming soon; a product with fabrics links to `fabric-swatches`; `/en/products/nope` → branded 404; axe, four widths with no sideways scroll (extend `apps/storefront/e2e/responsive.spec.ts` with a product page), both languages
- [X] T065 [P] [US3] Playwright `apps/storefront/e2e/lcp.spec.ts` (extend): a product page's main photo is the LCP element and LCP < 2.5 s on throttled mobile (SC-006)

### Implementation for User Story 3

- [X] T066 [P] [US3] Implement `apps/storefront/src/lib/catalog/choice.ts` and `productJsonLd` in `apps/storefront/src/lib/seo.ts`
- [X] T067 [P] [US3] Implement `apps/storefront/src/components/product/Gallery.tsx`, `Options.tsx`, `Dimensions.tsx`, `Delivery.tsx`, `PriceBlock.tsx`, `SwatchLink.tsx`, `AddToBag.tsx` per Adel's picks (research R9: native scroll snap and `<dialog>`, no gallery library)
- [X] T068 [US3] Create `apps/storefront/src/app/[locale]/products/[handle]/page.tsx` (snapshot, `generateMetadata`, JSON-LD, 404) and mark product pages built in `apps/storefront/src/lib/routes.ts`
- [X] T069 [P] [US3] Create `apps/storefront/src/app/sitemap.ts` and `apps/storefront/src/app/[locale]/sitemap.ts` from the snapshot and the navigation reader — Done: as route handlers, `apps/storefront/src/app/sitemap.xml/route.ts` and `apps/storefront/src/app/[locale]/sitemap.xml/route.ts` (Next's `sitemap.ts` cannot make an index), with `apps/storefront/src/lib/sitemap.ts`; the live shop's `robots.txt` names the index
- [X] T070 [P] [US3] Add the product page messages to `apps/storefront/src/messages/en.json` and `ar.json`
- [X] T071 [US3] ⏸ Adel: review the product page on the review site at phone and 2560 px in both languages; apply his changes and list them in `docs/homepage-design.md` — Done: approved as built (17 Dec 2026)

**Checkpoint**: PR 3 complete. Every piece has its page.

---

## Phase 6: User Story 4 - A shopper prices a custom size (Priority: P2) · PR 4

**Goal**: size rules in the back office and backend-priced custom sizes on the product page
(FR-012 to FR-024).

**Independent Test**: quickstart Phase 4; every row of contracts/pricing.md.

### Gates

- [X] T072 [US4] ⏸ Adel: samples of the sofa's custom size controls (sliders like the mattress, or others) and of the "outside the limits" message with the WhatsApp link (FR-020, `docs/decisions.md` "Still open"); record in `docs/decisions.md` and `docs/homepage-design.md` — Done: sliders with a drawing (C); the WhatsApp line at the end of a slider (A) (17 Dec 2026)
- [X] T073 [US4] ⏸ Adel: samples of the admin "Custom size rules" page and the product's rule panel; record his picks in `apps/backend/src/admin/README.md` — Done: a list with a side panel to edit (A), and the panel on the product's page as shown (17 Dec 2026, https://claude.ai/artifact/1cA5eAsfqucM7mJUJUpa36)
- [X] T074 [US4] ⏸ Adel: admin-or-code for every new text (custom size labels, "cm", price messages, WhatsApp message); record in `docs/content-model.md` — Done: all in code (A) (17 Dec 2026, https://claude.ai/artifact/1h3vXGHGCSUFL4Bz7XfMdy)

### Tests for User Story 4 ⚠️ write first

- [X] T075 [P] [US4] Unit test `apps/backend/src/modules/custom-size/__tests__/pricing.unit.spec.ts`: every row of contracts/pricing.md "Worked examples" (the 220.5 cm standard size included), rules 1–8 (limits included at both ends, equal to a standard size, smaller keeps, bigger scales, other options choose the standard sizes, sides missing), and the refusals (100% coverage)
- [X] T076 [P] [US4] Module test `apps/backend/src/modules/custom-size/__tests__/service.spec.ts`: create and update rules with data-model.md `custom_size_rule.name`, `custom_size_rule.measure` (`area` | `volume`), `custom_size_rule.price_method` (`next_size_up` | `straight_line`), `custom_size_rule.width_min_cm`, `custom_size_rule.width_max_cm`, `custom_size_rule.length_min_cm`, `custom_size_rule.length_max_cm`, `custom_size_rule.height_min_cm`, `custom_size_rule.height_max_cm` (whole cm, min ≤ max, height empty for area and required for volume)
- [X] T077 [P] [US4] Integration test `apps/backend/integration-tests/http/admin-custom-size-rules.spec.ts`: list with `product_count`; create, edit, delete; delete of a rule in use → 409 "Used by N products"; refused without a session (contracts/admin-api.md)
- [X] T078 [P] [US4] Integration test `apps/backend/integration-tests/http/admin-product-rule.spec.ts`: `POST /admin/products/:id/custom-size-rule` sets or clears the link; refused when a variant lacks a side the rule needs or two standard sizes clash (data-model.md validation rules), naming the sizes; changing a variant's sizes on a product with a rule is checked the same way
- [X] T079 [P] [US4] Integration test `apps/backend/integration-tests/http/store-custom-size-prices.spec.ts`: every contracts/pricing.md example through `POST /store/custom-size-prices`; sale prices used during a sale; velvet standard sizes for a velvet variant; 400 and 404 cases of contracts/store-api.md; refused without the key
- [X] T080 [P] [US4] Integration test `apps/backend/integration-tests/http/seed-rules.spec.ts`: the seed adds the Sofa and Mattress rules once with the starting limits of data-model.md "Already decided"; after the owner deletes one, a new seed run does not bring it back — Done: a store seeded before the rules existed gets them on its next run too; a deleted rule stays marked as deleted, so the seed knows
- [X] T081 [P] [US4] Page and widget tests `apps/backend/src/admin/routes/__tests__/custom-size-rules.unit.spec.tsx` and `apps/backend/src/admin/widgets/__tests__/custom-size-rule.unit.spec.tsx`
- [X] T082 [P] [US4] Unit test `apps/storefront/src/lib/catalog/custom-size.test.ts`: sends sizes with the chosen variant; drops an older answer when a newer size was asked (sequence numbers); timeout 2.5 s → "failed"; a 404 (the product has no rule any more) → "no rule"; never cached (FR-021, data-model.md "Custom size price" state transitions) — Done: the order of the answers is in `useCustomPrice.test.tsx`; the route between the browser and the backend in `apps/storefront/src/app/api/custom-size-prices/route.test.ts`
- [X] T083 [P] [US4] Component tests `apps/storefront/src/components/product/Sliders.test.tsx` and `CustomSize.test.tsx`: two sliders 70–300 step 1, no typed box, `aria-valuetext` "160 cm", arrow keys move 1 cm, right to left in Arabic; states priced / outside limits (WhatsApp link with product and size) / failed (Try again) / no rule (the custom size controls hide); sofa controls per Adel's pick — Done: `CustomSize.test.tsx` covers the sliders, `ProductView.custom.test.tsx` the states on the page
- [X] T084 [P] [US4] Playwright `apps/storefront/e2e/custom-size.spec.ts`: mattress 130 × 195 → EGP 17,500, 200 × 210 → EGP 28,000, 301 → WhatsApp; sofa 242 × 100 × 85 → EGP 83,658; the price shows within 1 s of a slider stopping on a throttled mobile profile (measure first; the limit is the spec's); the address keeps `l` and `w`, and a shared link opens the same size and price (FR-023); keyboard only; backend stopped → message, no price; axe; both languages (SC-002, SC-003) — Done: the price shows about 0.2–0.4 s after a slider stops (limit 1 s); the sofa example is on the one-size outdoor sofa

### Implementation for User Story 4

- [X] T085 [US4] Create the module `apps/backend/src/modules/custom-size/` (`models/custom-size-rule.ts` with data-model.md `custom_size_rule.name`, `custom_size_rule.measure`, `custom_size_rule.price_method`, `custom_size_rule.width_min_cm`, `custom_size_rule.width_max_cm`, `custom_size_rule.length_min_cm`, `custom_size_rule.length_max_cm`, `custom_size_rule.height_min_cm`, `custom_size_rule.height_max_cm` and `id` prefix `csrule`, `service.ts`, `index.ts`), register it, generate the migration
- [X] T086 [US4] Implement `apps/backend/src/modules/custom-size/pricing.ts` per contracts/pricing.md using `roundFraction` from `src/lib/money.ts`; standard sizes with fractions are scaled by one power of ten to whole numbers first; add its 100% threshold to `apps/backend/jest.config.mjs` (T001)
- [X] T087 [US4] Create the link `apps/backend/src/links/product-custom-size-rule.ts` (product → rule, many to one) and the delete guard (a rule in use cannot be deleted)
- [X] T088 [P] [US4] Add `apps/backend/src/api/admin/custom-size-rules/` (list, create, update, delete with validators) and `apps/backend/src/api/admin/products/[id]/custom-size-rule/route.ts`; add the variant-size check for products with a rule to `apps/backend/src/api/middlewares.ts` — Done: the variant check is a workflow hook (`apps/backend/src/workflows/hooks/variant-sizes.ts`), not a middleware, so bulk edits and imports are checked too
- [X] T089 [P] [US4] Add `apps/backend/src/api/store/custom-size-prices/route.ts` and `validators.ts` (contracts/store-api.md "Custom size price") calling a workflow `apps/backend/src/workflows/custom-size-price/` that loads the rule, the matching variants and their current prices; add the workflow's 100% threshold `./src/workflows/custom-size-price/` to `apps/backend/jest.config.mjs` (T001)
- [X] T090 [P] [US4] Add `apps/backend/src/workflows/seed/ensure-size-rules.ts` to the once-per-database part of `apps/backend/src/scripts/seed.ts`, and the custom size fields to the `/store/products` `allowFields` — Done: added when the store has never had a rule (`ensure-size-rules.ts`)
- [X] T091 [P] [US4] Implement the admin page `apps/backend/src/admin/routes/custom-size-rules/page.tsx` and the widget `apps/backend/src/admin/widgets/custom-size-rule.tsx` (`product.details.side.after`) per Adel's picks — Done: the widget is `product-size-rule.tsx`, so the admin shows it under "Casamia details"
- [X] T092 [US4] Implement `apps/storefront/src/lib/catalog/custom-size.ts`, `apps/storefront/src/components/product/Sliders.tsx` and `CustomSize.tsx` (research R7, R15), wire them into the product page with `l`, `w`, `h` in the address (contracts/routes.md "Product page query"), and add the messages to `en.json` and `ar.json` — Done: with `SofaDrawing.tsx`, `useCustomPrice.ts` and the route `apps/storefront/src/app/api/custom-size-prices/route.ts`
- [X] T093 [US4] Give the test catalogue's mattress and sofas (added in T032) the Mattress and Sofa rules in `apps/backend/src/scripts/placeholder-catalogue.ts`, adding only the standard sizes contracts/pricing.md needs that T032 lacks
- [X] T094 [US4] ⏸ Adel: try custom sizes on the review site on his phone in both languages; apply his changes and list them in `docs/homepage-design.md` — Done: approved, with one change: arrows on the sides of the product's large photo, the next photo inside (B2) (17 Dec 2026)

**Checkpoint**: PR 4 complete. Sofas and mattresses price any size within their limits.

---

## Phase 7: User Story 5 - A shopper searches the shop (Priority: P2) · PR 5

**Goal**: search in English and Arabic with the listing's sort and filters (FR-028).

**Independent Test**: quickstart Phase 5, step 1.

### Gates

- [X] T095 [US5] ⏸ Adel: samples of the header's search (how it opens on phone and desktop) and the results page; admin-or-code for its texts; record in `docs/homepage-design.md` and `docs/content-model.md` — Done 17 Dec 2026: a panel from the header (A), texts in code

### Tests for User Story 5 ⚠️ write first

- [X] T096 [P] [US5] Unit test `apps/storefront/src/lib/catalog/search.test.ts`: normalisation (diacritics, tatweel, أ إ آ → ا, ى → ي, ة → ه, Arabic-Indic digits); every word must match name, material line or a category name; English names match on the Arabic site; full-name matches first; spaces or symbols only → empty; every test product found by its full name in both languages (research R4, SC-005)
- [X] T097 [P] [US5] Page and component tests `apps/storefront/src/app/[locale]/search/page.test.tsx` and `apps/storefront/src/components/layout/SearchBox.test.tsx`: `q` kept in the address, sort and filters as on a category page, empty and no-match states with the categories, keyboard use
- [X] T098 [P] [US5] Playwright `apps/storefront/e2e/search.spec.ts`: "sofa" on `/en`, «كنبة» on `/ar`, a full name first, filter by material, no match; axe; four widths with no sideways scroll (extend `apps/storefront/e2e/responsive.spec.ts` with `/en/search` and `/ar/search`)

### Implementation for User Story 5

- [X] T099 [P] [US5] Implement `apps/storefront/src/lib/catalog/search.ts`
- [X] T100 [US5] Create `apps/storefront/src/app/[locale]/search/page.tsx` and `apps/storefront/src/components/layout/SearchBox.tsx` per Adel's pick; mark `/search` built in `apps/storefront/src/lib/routes.ts`; wire the header's Search; add messages to `en.json` and `ar.json` — The panel asks the site's own `/api/search` while the shopper types (contracts/routes.md)

**Checkpoint**: search works in both languages.

---

## Phase 8: User Story 6 - The homepage and menus show the real catalogue (Priority: P2) · PR 5

**Goal**: "Picked for you" from its collection, "{n} pieces" counts, collections on the homepage
(FR-037 to FR-039), and counts on category pages' sub-category links.

**Independent Test**: quickstart Phase 5, steps 2 and 3.

### Gates

- [X] T101 [US6] ⏸ Adel: samples of collections in the homepage's card sections (if he wants them there) and of the "Picked for you" with real products; admin-or-code for anything new; record in `docs/homepage-design.md` and `docs/content-model.md` — Done 17 Dec 2026: collections as large photos after Picked for you (A), texts in code

### Tests for User Story 6 ⚠️ write first

- [X] T102 [P] [US6] Unit test `apps/storefront/src/lib/catalog/listing.test.ts` (extend): category counts = published products of a category and its sub-categories, each once, for homepage cards, menus and sub-category links (FR-038)
- [X] T103 [P] [US6] Component and page tests: `apps/storefront/src/components/home/PickedForYou.test.tsx` (first four of the collection marked by data-model.md `ProductCollection.metadata.home_section` = `picked_for_you`, in shop order; "View all" → its page; none → section left out), `CardSection.test.tsx` (counts shown when above zero; collections as cards), `apps/storefront/src/app/[locale]/shop/[handle]/page.test.tsx` (extend: sub-category links show their counts), `apps/storefront/src/app/[locale]/page.test.tsx` and `page.fallback.test.tsx` (backend down: saved copy or sections left out)
- [X] T104 [P] [US6] Widget test `apps/backend/src/admin/widgets/__tests__/category-image.unit.spec.tsx` (extend): on a collection, the homepage section list includes "Picked for you" and saves `ProductCollection.metadata.home_section`; also edits `ProductCollection.metadata.rank` and `ProductCollection.metadata.hidden` (001 D3)
- [X] T105 [P] [US6] Playwright `apps/storefront/e2e/home-part2.spec.ts` and `catalogue.spec.ts` (extend): Picked for you shows real products from the test catalogue; counts on cards and sub-category links match their pages; snapshots updated with Adel's approval — Snapshots retaken 17 Dec 2026: Rooms and the band show their numbers, collections are new, and the sections below moved by part of a pixel; waiting for Adel's approval with T110

### Implementation for User Story 6

- [X] T106 [US6] Add category counts to `apps/storefront/src/lib/catalog/listing.ts` and fill `productCount` of `NavCategory` in `navigation.ts` from the snapshot; show the counts on the sub-category links of `apps/storefront/src/app/[locale]/shop/[handle]/page.tsx`
- [X] T107 [US6] Change `apps/storefront/src/components/home/PickedForYou.tsx` and `apps/storefront/src/app/[locale]/page.tsx` to read Picked for you from its collection and the snapshot; remove `pickedForYou` from `apps/storefront/src/content/schema.ts` and `home.ts` (and its tests) — Done early (16 Dec 2026), with the homepage Adel picked after his review (version B, https://claude.ai/artifact/4kRiCPfyJb5iYRxiNzX5Fp): the section shows the collection's first four pieces as the shop's cards. `CardSection` was replaced by `RoomRail` (Rooms) and `PieceBand` (Storage, For the table, Textiles & Decor in one band), so T103 and T108 use those
- [X] T108 [US6] Show collections in the card sections their data-model.md `ProductCollection.metadata.home_section` names, in `apps/storefront/src/content/sections.ts` and `apps/storefront/src/components/home/CardSection.tsx`, per Adel's pick — As large photos after Picked for you (`components/home/CollectionPhotos.tsx`), not as cards in the sections. The placeholder shop got two example collections
- [X] T109 [US6] Extend the photo panel `apps/backend/src/admin/widgets/category-image.tsx` for collections: the `picked_for_you` value of data-model.md `ProductCollection.metadata.home_section`, `ProductCollection.metadata.rank` and `ProductCollection.metadata.hidden` — The panel moved to `apps/backend/src/admin/lib/homepage-panel.tsx`, shared by `category-image.tsx` and the new `collection-image.tsx`; POST /admin/category-images takes a `collection_id` too
- [X] T110 [US6] ⏸ Adel: review the homepage with real products on the review site; apply his changes and list them in `docs/homepage-design.md` — Done 17 Dec 2026: Adel approved the homepage, the search and the retaken snapshots with PR #20, no changes asked

**Checkpoint**: PR 5 complete. Search works and the homepage shows the real catalogue.

---

## Phase 9: User Story 7 - A shopper shops the look (Priority: P3) · PR 6

**Goal**: looks with pins, made in the back office, on room and product pages (FR-041, FR-042).

**Independent Test**: quickstart Phase 6, step 1.

### Gates

- [X] T111 [US7] ⏸ Adel: samples of a look on a room page and on a product page (pins, small card) and of the admin "Looks" page; admin-or-code for its texts; record in `docs/homepage-design.md` and `docs/content-model.md` — Done 17 Dec 2026: a pin opens a card (A); one product may have several pins, joined by thin lines (A); looks get a page of their own instead of the room pages, reached from the homepage by a banner (B), and show on their pieces' pages; the back office page is a full window (A); texts in code

### Tests for User Story 7 ⚠️ write first

- [X] T112 [P] [US7] Module test `apps/backend/src/modules/look/__tests__/service.spec.ts`: looks with data-model.md `look.name` (translatable), `look.rank`, `look.hidden`; pins with `look_pin.x` and `look_pin.y` (whole numbers 0–1000) and `look_pin.rank`; out-of-range pins refused; deleting a look deletes its pins
- [X] T113 [P] [US7] Integration test `apps/backend/integration-tests/http/admin-looks.spec.ts`: create, edit, delete, set pins, photo through the 001 photo panel route with the look as owner; refused without a session
- [X] T114 [P] [US7] Integration test `apps/backend/integration-tests/http/store-looks.spec.ts`: shown looks only, Arabic names, pins with product ids, room category id (contracts/store-api.md "Looks")
- [X] T115 [P] [US7] Page test `apps/backend/src/admin/routes/__tests__/looks.unit.spec.tsx`: upload, place pins by click and by keyboard, pick a product, save
- [X] T116 [P] [US7] Component tests `apps/storefront/src/components/look/Look.test.tsx` and `Pin.test.tsx`: pins of products not in the snapshot dropped, a look with none not shown; card by tap, click and focus; each pin named for screen readers; reduced motion — `cardSide` and `cardPlace` in `lib/catalog/looks.test.ts`; the product page's section in `components/look/ProductLooks.test.tsx`; a pin is in `Look.tsx`, so there is no `Pin.test.tsx`
- [X] T117 [P] [US7] Playwright `apps/storefront/e2e/looks.spec.ts`: a look on its room page and on a pinned product's page; mouse, touch and keyboard; axe; no sideways scroll at the four widths; both languages

### Implementation for User Story 7

- [X] T118 [US7] Create the module `apps/backend/src/modules/look/` (`models/look.ts`, `models/look-pin.ts` with data-model.md `look.name` (translatable), `look.rank`, `look.hidden`, `look_pin.look_id`, `look_pin.x`, `look_pin.y`, `look_pin.rank` and prefixes `look`, `lpin`), register it, generate the migration
- [X] T119 [US7] Create the links in `apps/backend/src/links/`: look ↔ photo (`category_media`), look → room (`ProductCategory`), pin → product (data-model.md D14)
- [X] T120 [P] [US7] Add `apps/backend/src/api/admin/looks/` (routes and validators), `apps/backend/src/api/store/looks/route.ts`, and extend `apps/backend/src/api/admin/category-images/` to accept a look as owner — The pins are saved with the look (`POST /admin/looks`, `/admin/looks/:id`), not on a route of their own; the order on `/admin/look-order`
- [X] T121 [P] [US7] Implement the admin page `apps/backend/src/admin/routes/looks/page.tsx` per Adel's pick
- [X] T122 [US7] Read looks with the snapshot in `apps/storefront/src/lib/catalog/snapshot.ts`; implement `apps/storefront/src/components/look/Look.tsx` and `Pin.tsx`; show looks on `shop/[handle]/page.tsx` and `products/[handle]/page.tsx`; add messages; add a look to the test catalogue — With T111's picks: the page `apps/storefront/src/app/[locale]/looks/page.tsx` and the homepage banner instead of `shop/[handle]/page.tsx`

**Checkpoint**: looks work end to end.

---

## Phase 10: User Story 8 - A shopper finds the pieces they looked at (Priority: P3) · PR 6

**Goal**: the "Recently viewed" row, kept only in the browser (FR-043).

**Independent Test**: quickstart Phase 6, step 2.

### Gates

- [X] T123 [US8] ⏸ Adel: samples of the "Recently viewed" row on the product page; admin-or-code for its heading; record in `docs/homepage-design.md` and `docs/content-model.md` — Done 17 Dec 2026: large cards that slide (A); heading in code

### Tests for User Story 8 ⚠️ write first

- [X] T124 [P] [US8] Unit test `apps/storefront/src/lib/recent.test.ts`: key `casamia:recent`, up to 8 ids, newest first, no duplicates, the current product left out; storage that throws → empty list and no error (research R14)
- [X] T125 [P] [US8] Route and component tests `apps/storefront/src/app/[locale]/recent/route.test.ts` (cards from the snapshot, unknown or hidden ids dropped, at most 8 ids accepted, `noindex`) and `apps/storefront/src/components/recent/RecentlyViewed.test.tsx` (no row with none) — The route is `/api/recent`, beside `/api/search`
- [X] T126 [P] [US8] Playwright `apps/storefront/e2e/recent.spec.ts`: three products then a fourth; the row shows the three, newest first; survives a reload; cleared storage empties it; no request to the backend from the browser

### Implementation for User Story 8

- [X] T127 [P] [US8] Implement `apps/storefront/src/lib/recent.ts` and `apps/storefront/src/app/[locale]/recent/route.ts` — `apps/storefront/src/app/api/recent/route.ts`
- [X] T128 [US8] Implement `apps/storefront/src/components/recent/RecentlyViewed.tsx`, add it to the product page, add its messages — The sliding row is shared with the homepage's Rooms (`components/ui/Rail.tsx`)

**Checkpoint**: PR 6 complete.

---

## Phase 11: User Story 9 - A shopper reads approved reviews on a product page (Priority: P3) · PR 7

**Goal**: reviews kept, approved in the back office and shown (FR-044 to FR-047).

**Independent Test**: quickstart Phase 7.

### Gates

- [X] T129 [US9] ⏸ Adel: samples of the product page's reviews list and the admin "Reviews" page; admin-or-code for their texts; record in `docs/homepage-design.md` and `docs/content-model.md`

### Tests for User Story 9 ⚠️ write first

- [X] T130 [P] [US9] Module test `apps/backend/src/modules/review/__tests__/service.spec.ts`: data-model.md `review.display_name`, `review.body`, `review.locale` (`en` | `ar`), `review.status` (`waiting` | `approved` | `rejected`, starts `waiting`), `review.on_homepage` (default false, only while approved), `review.approved_at` (set on approval); transitions of data-model.md "Review"; one review per product per order (002 stores the order link only; the check that the order was delivered and holds the product comes with feature 003's review form)
- [X] T131 [P] [US9] Integration test `apps/backend/integration-tests/http/admin-reviews.spec.ts`: list by status; approve, reject, show on homepage; `on_homepage` refused unless approved; rejecting clears it; refused without a session — Also: a rejected review approved again; a review missing its product or order left out
- [X] T132 [P] [US9] Integration test `apps/backend/integration-tests/http/store-reviews.spec.ts`: `GET /store/products/:id/reviews` and `GET /store/reviews/homepage` return approved reviews only, newest first, with the fields of contracts/store-api.md "Reviews"; unpublished product → 404 — Also: a deleted product takes its reviews with it
- [X] T133 [P] [US9] Page test `apps/backend/src/admin/routes/__tests__/reviews.unit.spec.tsx`
- [X] T134 [P] [US9] Component tests `apps/storefront/src/components/product/Reviews.test.tsx` (newest first, name, date, text, Arabic text right to left on the English site, no section with none) and `apps/storefront/src/components/home/Reviews.test.tsx` (extend: picked reviews; placeholders until any are picked) — The homepage's component is unchanged (it takes a list): picked reviews and placeholders are tested in `lib/catalog/reviews.test.ts` (`homeReviews`), `app/[locale]/page.test.tsx` and `page.reviews.test.tsx`
- [X] T135 [P] [US9] Playwright `apps/storefront/e2e/reviews.spec.ts`: approve a test review in the admin; within the saved-copy time it shows on the product page; waiting and rejected never show (SC-010) — Its own Playwright project `reviews`, on port 3204, before `catalogue`; a CI step of its own

### Implementation for User Story 9

- [X] T136 [US9] Create the module `apps/backend/src/modules/review/` (`models/review.ts` with data-model.md `review.display_name`, `review.body`, `review.locale`, `review.status`, `review.on_homepage`, `review.approved_at` and prefix `rev`), register it, generate the migration; links review → product and review → order in `apps/backend/src/links/` (data-model.md D15)
- [X] T137 [P] [US9] Add `apps/backend/src/api/admin/reviews/` and `apps/backend/src/api/store/products/[id]/reviews/route.ts`, `apps/backend/src/api/store/reviews/homepage/route.ts`
- [X] T138 [P] [US9] Implement the admin page `apps/backend/src/admin/routes/reviews/page.tsx` per Adel's pick
- [X] T139 [US9] Read reviews in the storefront with the saved-copy rule (`apps/storefront/src/lib/catalog/reviews.ts` and test); implement `apps/storefront/src/components/product/Reviews.tsx`; feed `apps/storefront/src/components/home/Reviews.tsx` from picked reviews; add test reviews to the test catalogue (orders created by the script) — The sample orders are written straight to the order module, so they hold no stock back; every example review says it is a sample

**Checkpoint**: reviews work end to end.

---

## Phase 12: Polish & cross-cutting concerns · PR 7

- [X] T140 Run every phase of `specs/002-catalogue/quickstart.md` on a fresh clone (as 001 T202) and fix the guide where it is wrong — Done 19 Dec 2026 on a clone of this branch with a new database: install, lint, typecheck, build, seed and catalogue twice each, the Store API checks of phases 1 and 7, the storefront tests. Fixed: a test that only linted with Medusa's generated types present; the guide now says to migrate after a phase that adds a module, and the seed (not the catalogue) adds the size rules. The browser tests and the backend suite ran in the working copy (the browser tests need port 3200)
- [X] T141 [P] Run axe and Lighthouse on staging for `/en/shop/living`, a collection, `/en/sale`, a product page and `/ar/search?q=…` at phone and desktop; record the results in `specs/002-catalogue/checklists/` (SC-006, SC-008) — 19 Dec 2026, on `main` after the merge: axe 28 checks (5 pages and the filter and search panels, 375 and 1440 px, both languages), no serious or critical issue; Lighthouse phone 1.46–2.07 s (main photo every time), accessibility 100 everywhere; results in `checklists/success-criteria.md`
- [X] T142 [P] Check every success criterion SC-001 to SC-012 with its evidence in `specs/002-catalogue/checklists/success-criteria.md` — Ten met in CI; SC-001 and SC-012 (the built site) wait for Adel on staging, SC-006 and SC-008 also for T141
- [X] T143 [P] Bring `docs/decisions.md`, `docs/tech-spec.md`, `docs/content-model.md`, `design/PHOTO-SOURCES.md` and `apps/backend/src/admin/README.md` up to date with what was built — Also the tech spec's product model (looks, reviews, fabrics, tags); no new photos in phase 7
- [X] T144 Deploy to staging, run the post-deploy check (`deploy/tests/post-deploy.test.ts`, extended with `/en/shop`, a product page and `/en/sale`), and ask Adel for his final review on his phone and 2560 px screen in both languages (SC-012) — Deployed 19 Dec 2026 (ba96915): the review tables migrated at start, the example catalogue added the 6 sample reviews, post-deploy check 12 of 12; the test stack now loads the example catalogue so the same checks pass there (`pnpm test:deploy`, 88 of 88). Waits for Adel's final review (SC-001, SC-012) Reviewed by Adel (25 Dec 2026).

---

## Dependencies & execution order

### Phase dependencies

- Setup and Foundational (PR 1) come first; nothing starts before the money helper and VAT.
- US1 (PR 1) before every other story: the data and the catalogue snapshot feed every page.
- US2 (PR 2) before US3, US5 and US6: listing, routes and cards are reused.
- US3 (PR 3) before US4, US7, US8 and US9: they add to the product page.
- US4 (PR 4), US5 + US6 (PR 5), US7 + US8 (PR 6), US9 (PR 7) follow in that order, one PR at a
  time (plan.md). Polish closes PR 7.

### Inside each story

Gates (⏸) → tests (failing) → models and migrations → services and workflows → routes → admin
panels → storefront → Adel's review.

### Parallel opportunities

Tasks marked [P] in one story touch different files: the tests of a story can be written
together, and backend routes beside storefront components once the models exist.

## Parallel example: User Story 2

```text
After the gates T034–T036, write the tests together:
  T037 T038 T039 T040 T041 (storefront) · T042 T043 T044 T045 (backend) · T046 T047 (browser)
Then, with T048 (routes) done first on the storefront side:
  T049 listing · T051 components · T053 messages · T054 shop order · T055 % off
```

## Parallel example: User Story 4

```text
After the gates T072–T074, write the tests together: T075–T084
Then: T085 module → T086 pricing → T087 link → T088 ∥ T089 ∥ T090 ∥ T091 → T092 storefront → T093
```

## Implementation strategy

### MVP first

PR 1 (US1) is the MVP of the back office: the owner can enter the real catalogue while the shop
pages are built. PR 2 and PR 3 (US2, US3) make it visible; together they are the shop's MVP.

### Incremental delivery

One PR per delivery phase, each reviewed and merged by Adel before the next starts; each leaves
the review site and staging working.

## Notes

- Data structures are as approved in `data-model.md`; any change goes back to Adel first.
- Never compute a price in the storefront (constitution I); custom sizes always ask the backend.
- Keep `docs/content-model.md` and `design/PHOTO-SOURCES.md` current in every PR.
