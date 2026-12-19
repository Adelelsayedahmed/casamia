# Success criteria of feature 002, with their evidence (T142)

Checked on 19 Dec 2026, on the branch of delivery phase 7. "Met" means a test checks it on every CI
run, and it passed on this branch. After the merge, staging was checked the same day (T141, below).
Two criteria need Adel on staging: they are marked "Waits" with what is left.

| Criterion | Status | Evidence |
|---|---|---|
| SC-001: the owner adds a sofa (2 sizes × 3 fabrics, both languages, 4 photos) in under 15 minutes, on the site within 5 | Waits: Adel times it on staging (T144) | The steps work: `apps/backend/integration-tests/http/admin-product-detail.spec.ts`, `admin-image-texts.spec.ts`, `admin-publish.spec.ts`, `admin-prices.spec.ts`; the saved copy refreshes within `CATALOG_CACHE_SECONDS` (300): `apps/storefront/e2e/catalogue.spec.ts` |
| SC-002: every worked price example comes out exactly | Met | `apps/backend/src/modules/custom-size/__tests__/pricing.unit.spec.ts` "the worked examples (SC-002)" (sofa 74,000, 74,800, 83,658, velvet 81,250; mattress 24,000, 28,000, 17,500); `apps/backend/src/workflows/percent-off/__tests__/percent-off.unit.spec.ts` (15% off 47,990 → 40,792); on the site: `apps/storefront/e2e/custom-size.spec.ts` |
| SC-003: a custom size's price shows within 1 s of the slider stopping, phone over 4G | Met | `apps/storefront/e2e/custom-size.spec.ts` "the price shows within 1 second of a slider stopping, on a phone over 4G (SC-003)" |
| SC-004: a sort or filter of up to 100 products shows the exact new list within 1 s | Met | `apps/storefront/e2e/listing.spec.ts` "a sort or filter shows the new list within 1 second (SC-004)"; `apps/storefront/src/lib/catalog/listing.test.ts` "sorts and filters 100 products well within a second" and the exact-list cases |
| SC-005: a product's full name, English or Arabic, finds it first, for every test product | Met | `apps/storefront/src/lib/catalog/search.test.ts` "finds every piece first by its full name" (en, ar); `apps/storefront/e2e/search.spec.ts` |
| SC-006: product, category, collection, sale and search pages show their main photo within 2.5 s, phone over 4G | Met: in CI for the product page and the homepage; on staging for all five pages (T141, below: 1.5–2.1 s) | `apps/storefront/e2e/lcp.spec.ts` (Lighthouse's mobile settings); the main photo is fetched first on every page: `products/[handle]/page.test.tsx`, `looks/page.test.tsx`, `components/catalogue/PieceTile.tsx` |
| SC-007: no new page scrolls sideways at 375, 768, 1440 and 2560 px, both languages | Met | `apps/storefront/e2e/listing.spec.ts` (shop, a category, a collection, the sale), `e2e/responsive.spec.ts` (product pages with reviews and looks, a custom size, search, looks), `e2e/search.spec.ts` (the panel), `e2e/recent.spec.ts`, `e2e/custom-size.spec.ts` |
| SC-008: zero serious or critical accessibility issues on every new page and open panel, both languages, phone and desktop; keyboard only | Met: in CI, and on staging (T141, below) | axe on every width: `e2e/responsive.spec.ts`, `e2e/listing.spec.ts` (filter panel), `e2e/looks.spec.ts` (open look), `e2e/product.spec.ts` (gallery), `e2e/reviews.spec.ts`; keyboard: `e2e/product.spec.ts` (pickers, gallery), `e2e/looks.spec.ts` (pins), `e2e/search.spec.ts` (panel) |
| SC-009: every published product, category and collection in the per-language sitemaps with the other-language link; valid product data | Met | `apps/storefront/src/app/[locale]/sitemap.xml/route.test.ts`, `src/app/sitemap.xml/route.test.ts`, `e2e/product.spec.ts` "the sitemaps list the product pages in both languages"; product data: `src/lib/seo.test.ts`, `products/[handle]/page.test.tsx` |
| SC-010: hidden products and collections, waiting or rejected reviews, on no page, count, search result or sitemap | Met | Sitemaps: `sitemap.xml/route.test.ts` (hidden collection, draft products); Store API: `apps/backend/integration-tests/http/store-products.spec.ts` (draft), `store-collections.spec.ts`, `store-reviews.spec.ts`; the site: `e2e/reviews.spec.ts` (waiting and rejected never show) |
| SC-011: any published product at most 3 taps or clicks from the homepage | Met | `apps/storefront/e2e/links.spec.ts` "every piece is at most 3 clicks from the homepage" |
| SC-012: Adel approves the pages from samples, then on the built site on his phone and 2560 px screen | Samples: met. Built site: waits for Adel on staging (T144) | Samples picked for every page and panel, recorded in `docs/homepage-design.md` and `docs/decisions.md` (shop pages, product page, custom sizes, search, looks, recently viewed, reviews: 19 Dec 2026) |

## On staging (T141, 19 Dec 2026)

Staging at https://144-24-212-171.sslip.io, on `main` after the phase 7 merge (ba96915), with the
example catalogue and its sample reviews. Checked from a laptop.

**axe** (the repository's own check, `seriousA11yIssues` in `apps/storefront/e2e/fixtures.ts`:
serious or critical issues, motion stilled), at 375 and 1440 px, in English and Arabic, on
`/shop/living`, `/collections/quiet-linen`, `/sale`, `/products/nile-sofa` (with its reviews) and
`/search?q=sofa`, plus the open filter panel and the open search panel with results: 28 checks,
no serious or critical issue.

**Lighthouse 13.8.0.** Phone: Lighthouse's mobile settings (slow 4G, 4× slower processor), three
runs per page, the middle largest paint kept. Desktop: its desktop settings, one run. On every page
the largest paint is the main photo: the page's header photo on the category, collection and sale,
the gallery's first photo on the product page, the first result's photo on the search.

| Page | Phone: largest paint (runs) | Phone: performance | Desktop: largest paint, performance | Accessibility |
|---|---|---|---|---|
| `/en/shop/living` | 1.46 s (1.44, 1.46, 2.19) | 88 | 0.41 s, 100 | 100 |
| `/en/collections/quiet-linen` | 1.84 s (1.56, 1.84, 2.18) | 94 | 0.37 s, 100 | 100 |
| `/en/sale` | 1.69 s (1.62, 1.69, 2.15) | 96 | 0.61 s, 100 | 100 |
| `/en/products/nile-sofa` | 1.51 s (1.39, 1.51, 1.54) | 91 | 0.35 s, 100 | 100 |
| `/ar/search?q=كنبة` | 2.07 s (2.04, 2.07, 2.28) | 94 | 0.47 s, 100 | 100 |

Every run, not just the middle one, showed the main photo within 2.5 s (SC-006).

**After the deploy** (T144): `STAGING_URL=https://144-24-212-171.sslip.io pnpm test:post-deploy`,
12 of 12 (HTTPS, `/en`, `/ar`, `/en/shop`, `/en/sale`, the Nile sofa's page, the admin's sign-in,
headers, "do not index", no password, the images for both CPU types).
