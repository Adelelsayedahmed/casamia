# Quickstart: check feature 002, phase by phase

Builds on `specs/001-store-foundation/quickstart.md` (prerequisites, dev databases, `.env`
files, the seed, the review site on :3200). Each phase ends with these green, as in 001:

```
pnpm lint && pnpm typecheck
pnpm --filter backend test            # unit + integration, coverage ≥ 99%, money code 100%
pnpm --filter storefront test         # Vitest, coverage ≥ 99%, money display 100%
SITE_URL=http://localhost:3200 pnpm --filter storefront build
ADMIN_EMAIL=… ADMIN_PASSWORD=… MEDUSA_BACKEND_URL=… MEDUSA_PUBLISHABLE_KEY=… pnpm --filter storefront test:e2e
```

After pulling a phase that adds a module or a link (the looks in phase 6, the reviews in phase 7),
run `pnpm --filter backend exec medusa db:migrate` before starting the backend.

Load the test catalogue once per dev database: `pnpm --filter backend placeholder-catalogue`
(research R16). It adds placeholder products, fabrics, colour and material tags, a sale, three
collections, three looks and sample reviews, each from a sample order; the Sofa and Mattress size
rules come from the seed. Run again, it adds only what is missing, and the looks and reviews only
while the shop has none.

## Phase 1: catalogue data and back office

1. `pnpm --filter backend seed` on a fresh database, then again: the Egypt tax region (14%) and
   the Sofa and Mattress rules exist once.
2. In the admin, create a sofa: 2 sizes × 3 library fabrics, English and Arabic text, 4 photos
   with alt text, lead time, team delivery. Save a price of 68,000.50 → "Prices are whole
   pounds". Publish without a photo → refused.
3. `curl` the Store API with the key and `x-medusa-locale: ar-EG`: Arabic name, material line,
   care notes and fabric names; `calculated_amount` 68,000, tax inclusive.

## Phase 2: shop pages

1. Open `/en/shop`, `/en/shop/living`, `/ar/shop/living`, a collection, `/en/sale`.
2. Sort by price, filter by colour and "Ready to ship", press Back: the list and the address come
   back.
3. Reorder two products on "Shop order"; within 5 minutes both pages follow.
4. "% off" 15 on a variant at 47,990 → sale price 40,792; the card shows it with 47,990 struck.
5. Stop the backend: the pages still show (saved copy); restart with no copy: friendly error page.

## Phase 3: product page

1. Open a product in both languages: pick size and fabric (price, dimensions and photo follow,
   the address keeps `v`), open the gallery, close it with Escape.
2. "Ready to ship" vs lead time; delivery line by class; swatch link; "Add to bag" → coming soon.
3. `/en/products/nope` → 404. `/en/sitemap.xml` lists every published product; the page's
   JSON-LD passes a structured data validator.

## Phase 4: custom sizes

1. On the Custom size rules page, edit a limit; delete a rule in use → "Used by N products".
2. On a mattress, move the sliders to 130 × 195 → EGP 17,500; 200 × 210 → EGP 28,000; 301 →
   no price, WhatsApp link.
3. On a sofa with one size 220 × 95 × 80 at 68,000, set 242 × 100 × 85 → EGP 83,658.
4. Every row of `contracts/pricing.md` passes as a backend test.

## Phase 5: search and homepage

1. Search "sofa" on `/en` and «كنبة» on `/ar`; a full product name comes first; "   " → empty
   state.
2. Mark a collection `picked_for_you`, put four products in it: the homepage shows them within
   5 minutes and "View all" opens the collection.
3. Count the Living card's "{n} pieces", and the counts on the Living page's sub-category links,
   against their pages.

## Phase 6: Shop the look and recently viewed

1. On the Looks page, upload a photo, place 3 pins, two of them on one product; the looks page,
   reached from the homepage, and the pinned products' pages show it; each pin works by mouse,
   touch and keyboard, and the two light up together with one card.
2. Open three products, then a fourth: "Recently viewed" shows the three, newest first; hide one in
   the admin: it drops out within 5 minutes.

## Phase 7: reviews

1. On the Reviews page, approve one waiting test review and pick one for the homepage: the product
   page and the homepage show them within 5 minutes; waiting and rejected ones show nowhere.
