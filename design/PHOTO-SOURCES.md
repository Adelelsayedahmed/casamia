# Photo sources

Every photo added to the repo, with where it came from.

Category photos live in `apps/backend/src/scripts/seed-data/photos/` (phase 5): the placeholder
catalogue script uploads them to the backend's file storage, and the storefront shows them from
there. The storefront keeps the other photos in `apps/storefront/public/img/`.

## Mockup photos (`design/img/`)

These came with the approved mockup (commit a787fc4); their original source was not recorded.
All are placeholders, replaced by Casamia's own photoshoot before launch.

| Photo | Used in | Source |
|---|---|---|
| `v4-living.jpg` | mockup only; was Living until 16 Dec 2026 (`r-living.jpg` now) | mockup, source not recorded |
| `r-bedroom.jpg` | mockup only; was Bedroom until 16 Dec 2026 | mockup, source not recorded |
| `r-dining.jpg` | mockup only; was Dining until 16 Dec 2026 | mockup, source not recorded |
| `room-outdoor.jpg` | mockup only; was Outdoor until 16 Dec 2026 | mockup, source not recorded |
| `pk-3.jpg` | backend `seed-data/photos/`: Bookcases (Storage, menus) | mockup, source not recorded |
| `v5-living.jpg` | storefront `public/img/`: Hero slide 1, booking drawer: In your home | mockup, source not recorded |
| `v4-hero1.jpg` | storefront `public/img/`: Hero slide 2 | mockup, source not recorded |
| `v4-hero2.jpg` | storefront `public/img/`: Hero slide 3 | mockup, source not recorded |
| `v4-hero-bed.jpg` | storefront `public/img/`: Hero slide 4 | mockup, source not recorded |
| `sh-main.jpg` | storefront `public/img/`: Sale banner photo 1 | mockup, source not recorded |
| `sale-2.jpg` | storefront `public/img/`: Sale banner photo 2 | mockup, source not recorded |
| `sale-3.jpg` | storefront `public/img/`: Sale banner photo 3 | mockup, source not recorded |
| `st-shoe.jpg` | backend `seed-data/photos/`: Shoe cabinets (Storage, menus) | mockup, source not recorded |
| `pr-throw.jpg` | backend `seed-data/photos/`: Textiles (Textiles & Decor, menus) | mockup, source not recorded |
| `t-decor.jpg` | backend `seed-data/photos/`: Decor (Textiles & Decor, menus) | mockup, source not recorded |
| `workshop.jpg` | storefront `public/img/`: Made to measure (only 1000 px wide: soft on big screens) | mockup, source not recorded |
| `s-studio.jpg` | storefront `public/img/`: Designer spread | mockup, source not recorded |
| `so-editorial.jpg` | storefront `public/img/`: Showroom | mockup, source not recorded |
| `v4-showroom.jpg` | storefront `public/img/`: Booking drawer: At the showroom | mockup, source not recorded |
| `d-desk.jpg` | storefront `public/img/`: Booking drawer: By video call | mockup, source not recorded |

## Homepage part 1 placeholders (Adel picked them on 6 Dec 2026)

Real photographs from Unsplash, free under the Unsplash License, downloaded at 1600 px wide.

| Photo | Used in | Source |
|---|---|---|
| `t-dinner.jpg` | backend `seed-data/photos/`: Dinnerware (For the table) | https://unsplash.com/photos/plates-and-bowls-on-rack-LGCCSuoB8yM |
| `t-serve.jpg` | backend `seed-data/photos/`: Serveware (For the table) | https://unsplash.com/photos/five-round-white-ceramic-bowls-on-white-surface-SITGdvztUdg |
| `t-glass.jpg` | backend `seed-data/photos/`: Glassware (For the table) | https://unsplash.com/photos/a-table-set-with-plates-silverware-and-candles-bAhTdDUd3Nc |

## Shop page openings (16 Dec 2026)

Real photographs from Unsplash, free under the Unsplash License, 1800 to 2400 px wide. Adel saw
the Furniture and Living ones in the samples he picked from
(https://claude.ai/artifact/RmTSUEibKvE9DUFq8pf6Z3); the Storage one is shown to him in PR 2.

| Photo | Used in | Source |
|---|---|---|
| `r-furniture.jpg` | backend `seed-data/photos/`: Furniture (its page) | https://unsplash.com/photos/modern-living-room-with-leather-sofa-and-chairs-9-eNCZymvQk |
| `r-picked.jpg` | backend `seed-data/photos/`: the Picked for you collection (its page) | https://unsplash.com/photos/7mmmEkyk0aQ |

## Shop structure A placeholders (Adel picked them on 11 Dec 2026)

Real photographs from Unsplash, free under the Unsplash License, downloaded at 1400 px wide.
Options shown: https://claude.ai/artifact/UqrCztrzkpptpqHS2v7WwZ.

| Photo | Used in | Source |
|---|---|---|
| `c-cushions.jpg` | backend `seed-data/photos/`: Cushions (Textiles menu) | https://unsplash.com/photos/8sClZFNfmqo |
| `c-throws.jpg` | backend `seed-data/photos/`: Throws (Textiles menu) | https://unsplash.com/photos/PIO092tQcZE |
| `c-bed-linen.jpg` | backend `seed-data/photos/`: Bed linen (Textiles menu) | https://unsplash.com/photos/b3BUmhOSn5U |
| `c-mirrors.jpg` | backend `seed-data/photos/`: Mirrors (Decor menu) | https://unsplash.com/photos/HxUemC8YhKQ |
| `c-lighting.jpg` | backend `seed-data/photos/`: Lighting (Decor menu) | https://unsplash.com/photos/0Hs-Jz3xJos |
| `c-vases.jpg` | backend `seed-data/photos/`: Vases & objects (Decor menu) | https://unsplash.com/photos/e3kbIGL6U70 |

## Feature 002 test catalogue (`apps/backend/src/scripts/seed-data/photos/`)

Product photos for the placeholder catalogue script (development and browser tests only; staging
gets only what the owner adds). Real photographs, picked by Adel on 16 Dec 2026 from 2–5 options per kind.

| Photo | Used in | Source |
|---|---|---|
| `f-velvet.jpg` | backend `seed-data/photos/`: Fabric: Velvet | https://unsplash.com/photos/eh5U19w7tg4 |
| `f-linen.jpg` | backend `seed-data/photos/`: Fabric: Linen | https://unsplash.com/photos/2NDtPNiLcD0 |
| `f-boucle.jpg` | backend `seed-data/photos/`: Fabric: Bouclé | https://unsplash.com/photos/NWHf40nJ1J4 |

### The pieces (Adel, 16 Dec 2026: whole, on one solid background)

Product photos from the brands' own sites, used as placeholders until Casamia's own photoshoot and
kept in this repository at Adel's request (16 Dec 2026, knowing it is public). Each was set whole
and centred on pure white at 1800 × 1200 px; the shop tints the white to its own warm tone. The
maker's small label on the two mattresses is covered, so the shop shows no other brand's name.

| Photo | Used in | Source |
|---|---|---|
| `p-nile-sofa.jpg` | backend `seed-data/photos/`: Nile sofa | https://www.poliform.it/en/products/orbis-sofa/ |
| `p-zamalek-sofa.jpg` | backend `seed-data/photos/`: Zamalek sofa | https://www.poliform.it/en/products/owen-sofas/ |
| `p-siwa-sofa.jpg` | backend `seed-data/photos/`: Siwa loveseat | https://www.poliform.it/en/products/sunday-sofas/ |
| `p-aswan-armchair.jpg` | backend `seed-data/photos/`: Aswan armchair | https://www.poliform.it/en/products/owen-armchairs/ |
| `p-garden-city-armchair.jpg` | backend `seed-data/photos/`: Garden City armchair | https://www.poliform.it/en/products/leopold-armchairs/ |
| `p-dokki-coffee-table.jpg` | backend `seed-data/photos/`: Dokki coffee table | https://www.poliform.it/en/products/strata/ |
| `p-luxor-coffee-table.jpg` | backend `seed-data/photos/`: Luxor coffee table | https://www.poliform.it/en/products/westside-coffee-table/ |
| `p-fayoum-bookcase.jpg` | backend `seed-data/photos/`: Fayoum bookcase | https://www.poliform.it/en/products/aiko/ |
| `p-maadi-bed.jpg` | backend `seed-data/photos/`: Maadi bed | https://www.poliform.it/en/products/brera-beds/ |
| `p-dahab-bed.jpg` | backend `seed-data/photos/`: Dahab bed | https://www.poliform.it/en/products/jacqueline/ |
| `p-edfu-nightstand.jpg` | backend `seed-data/photos/`: Edfu nightstand | https://www.poliform.it/en/products/code-storage-units/ |
| `p-heliopolis-dining-table.jpg` | backend `seed-data/photos/`: Heliopolis dining table | https://www.poliform.it/en/products/henry-tables/ |
| `p-sinai-dining-table.jpg` | backend `seed-data/photos/`: Sinai dining table | https://www.poliform.it/en/products/monolith-tables/ |
| `p-menya-dining-chair.jpg` | backend `seed-data/photos/`: Menya dining chair | https://www.poliform.it/en/products/grace/ |
| `p-delta-dining-chair.jpg` | backend `seed-data/photos/`: Delta dining chair | https://www.poliform.it/en/products/curve-chairs/ |
| `p-karnak-sideboard.jpg` | backend `seed-data/photos/`: Karnak sideboard | https://www.poliform.it/en/products/symphony/ |
| `p-alexandria-console.jpg` | backend `seed-data/photos/`: Alexandria console | https://www.poliform.it/en/products/nara-console/ |
| `p-port-said-shoe-cabinet.jpg` | backend `seed-data/photos/`: Port Said shoe cabinet | https://www.poliform.it/en/products/free/ |
| `p-sahel-outdoor-sofa.jpg` | backend `seed-data/photos/`: Sahel outdoor sofa | https://www.poliform.it/en/products/ponte-sofas-outdoor/ |
| `p-gouna-outdoor-chair.jpg` | backend `seed-data/photos/`: Gouna outdoor chair | https://www.poliform.it/en/products/soori-day-outdoor/ |
| `p-nuweiba-mattress.jpg` | backend `seed-data/photos/`: Nuweiba mattress | https://www.ikea.com/gb/en/p/vatnestroem-pocket-sprung-mattress-firm-natural-90476437/ |
| `p-marsa-mattress.jpg` | backend `seed-data/photos/`: Marsa mattress | https://www.ikea.com/gb/en/p/vagstranda-pocket-sprung-mattress-firm-light-blue-10450785/ |
| `p-nubia-dinner-plates.jpg` | backend `seed-data/photos/`: Nubia dinner plates | https://fermliving.com/products/sekki-plate-small-cream |
| `p-fustat-serving-bowls.jpg` | backend `seed-data/photos/`: Fustat serving bowls | https://fermliving.com/products/koyo-bowls-o8-5-set-of-2-dark-brown-buff |
| `p-rosetta-glasses.jpg` | backend `seed-data/photos/`: Rosetta glasses | https://fermliving.com/products/ripple-long-drink-glasses-set-of-4-blush |
| `p-damietta-cushion.jpg` | backend `seed-data/photos/`: Damietta cushion | https://fermliving.com/products/rime-tufted-cushion-tan |
| `p-akhmim-throw.jpg` | backend `seed-data/photos/`: Akhmim throw | https://fermliving.com/products/dela-throw-natural-off-white |
| `p-mahalla-bed-linen.jpg` | backend `seed-data/photos/`: Mahalla bed linen | https://www.ikea.com/gb/en/p/aengslilja-duvet-cover-and-2-pillowcases-white-30608902/ |
| `p-manial-mirror.jpg` | backend `seed-data/photos/`: Manial mirror | https://www.poliform.it/en/products/circle/ |
| `p-agami-table-lamp.jpg` | backend `seed-data/photos/`: Agami table lamp | https://fermliving.com/products/ripple-table-lamp-white |
| `p-qena-vases.jpg` | backend `seed-data/photos/`: Qena vases | https://fermliving.com/products/dedali-vase-h18-dark-brown |
| `p-fabric-swatches.jpg` | backend `seed-data/photos/`: Fabric swatches | https://fermliving.com/collections/fabric-samples |

## Room photos (16 Dec 2026, homepage version B)

One matching set, all in the same warm, low light, picked by Adel from
https://claude.ai/artifact/4kRiCPfyJb5iYRxiNzX5Fp. Placeholders until Casamia's own photoshoot.
Each opens its category's page too. The Dining and Storage ones may be partly computer-made.

| Photo | Used in | Source |
|---|---|---|
| `r-living.jpg` | backend `seed-data/photos/`: Living (its page, Rooms) | https://www.poliform.it/en/products/orbis-sofa/ |
| `r-bedroom.jpg` | backend `seed-data/photos/`: Bedroom (its page, Rooms) | https://www.poliform.it/en/products/brera-beds/ |
| `r-dining.jpg` | backend `seed-data/photos/`: Dining (its page, Rooms) | https://www.poliform.it/en/products/monolith-tables/ |
| `c-entrance.jpg` | backend `seed-data/photos/`: Entrance (its page, Rooms) | https://www.poliform.it/en/products/nara-console/ |
| `room-outdoor.jpg` | backend `seed-data/photos/`: Outdoor (its page, Rooms) | https://www.poliform.it/en/products/ponte-sofas-outdoor/ |
| `r-storage.jpg` | backend `seed-data/photos/`: Storage (its page) | https://www.poliform.it/en/products/aiko/ |
| `mattress.jpg` | backend `seed-data/photos/`: Mattresses (its page, Mattresses banner) | https://fermliving.com/collections/textiles |

## Product page photos (17 Dec 2026)

The rooms and close-ups after the first photo of four test pieces, so the product page's gallery
can be tried. From the same Poliform products as each piece's first photo; placeholders until
Casamia's own photoshoot.

| Photo | Used in | Source |
|---|---|---|
| `pg-nile-sofa-1.jpg` | backend `seed-data/photos/`: Nile sofa, photo 2 | https://www.poliform.it/en/products/orbis-sofa/ |
| `pg-nile-sofa-2.jpg` | backend `seed-data/photos/`: Nile sofa, photo 3 | https://www.poliform.it/en/products/orbis-sofa/ |
| `pg-nile-sofa-3.jpg` | backend `seed-data/photos/`: Nile sofa, photo 4 | https://www.poliform.it/en/products/orbis-sofa/ |
| `pg-maadi-bed-1.jpg` | backend `seed-data/photos/`: Maadi bed, photo 2 | https://www.poliform.it/en/products/brera-beds/ |
| `pg-maadi-bed-2.jpg` | backend `seed-data/photos/`: Maadi bed, photo 3 | https://www.poliform.it/en/products/brera-beds/ |
| `pg-sahel-outdoor-sofa-1.jpg` | backend `seed-data/photos/`: Sahel outdoor sofa, photo 2 | https://www.poliform.it/en/products/ponte-sofas-outdoor/ |
| `pg-sahel-outdoor-sofa-2.jpg` | backend `seed-data/photos/`: Sahel outdoor sofa, photo 3 | https://www.poliform.it/en/products/ponte-sofas-outdoor/ |
| `pg-alexandria-console-1.jpg` | backend `seed-data/photos/`: Alexandria console, photo 2 | https://www.poliform.it/en/products/nara-console/ |
| `pg-alexandria-console-2.jpg` | backend `seed-data/photos/`: Alexandria console, photo 3 | https://www.poliform.it/en/products/nara-console/ |

## Collection photos (17 Dec 2026)

The two example collections' large photos on the homepage, and their pages' opening photos: the
pictures of the sample Adel picked (https://claude.ai/artifact/TXs2s4sM7QR6GYBDFNsCy1), copied from
the mockup's `design/img/`. Placeholders until Casamia's own photoshoot.

| Photo | Used in | Source |
|---|---|---|
| `co-outdoor.jpg` | backend `seed-data/photos/`: The Outdoor Edit | mockup (`room-outdoor.jpg`), source not recorded |
| `co-linen.jpg` | backend `seed-data/photos/`: Quiet Linen | mockup (`sig-sofa.jpg`), source not recorded |

## Looks (17 Dec 2026)

The room photos of the three example looks ("Shop the look"). The same pictures as a product's and
two rooms' photos above, copied so that each record keeps its own file. Placeholders until
Casamia's own photoshoot.

| Photo | Used in | Source |
|---|---|---|
| `lk-living.jpg` | backend `seed-data/photos/`: The lakeside living room | https://www.poliform.it/en/products/orbis-sofa/ |
| `lk-bedroom.jpg` | backend `seed-data/photos/`: The quiet bedroom | https://www.poliform.it/en/products/brera-beds/ |
| `lk-dining.jpg` | backend `seed-data/photos/`: The long table | https://www.poliform.it/en/products/monolith-tables/ |
