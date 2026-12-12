# Casamia: confirmed decisions

The single list of what Adel has confirmed (4 and 5 Dec 2026). This file wins over `plan.md` and
`tech-spec.md` where they differ.

## Business

- Casamia sells ONLY its own products, made in its own workshop: furniture, furniture
  accessories, and textiles (pillows, blankets, throws, bed linen), plus decor (mirrors, vases,
  lighting) and storage (shoe cabinets, bookcases).
- The range also includes mattresses, tableware, tables and TV units (Adel, 5 Dec 2026).
- Delivers anywhere in Egypt. Arabic and English. Prices in EGP.
- Numbers use Western digits in both languages: prices, dates, counts and the sale text
  ("خصم حتى 20%", not "٢٠٪") (Adel, 11 Dec 2026).
- Has a commercial register, a business bank account and a physical showroom.
- About 100 products at launch. Launch date not set.
- Custom-built website (not Shopify), built by Adel (software engineer) with Claude.
- Brand must NOT mention Cairo ("our own workshop"; Egypt only for delivery).

## Shop structure (starting proposal, 5 Dec 2026)

Adel chose structure B, "own lines" like Ariika, after research on luxury brand menus and Baymard
navigation studies. It is a starting proposal and stays flexible: Adel confirms or changes it after
seeing design samples (header and menus in feature 001 phase 3, homepage in phase 4).

- Header words: Furniture · Mattresses · Tableware · Textiles · Decor · Made to measure ·
  Showroom · Sale. The group words come from the admin's categories, so they change without code.
  Adel confirmed them from design samples on 5 Dec 2026 and picked "Made to measure" over
  "Bespoke" and "Custom"; header, menus and footer layout in `docs/homepage-design.md`.
- 10 starting categories: the groups Furniture, Mattresses, Tableware, Textiles and Decor, and
  inside Furniture the rooms Living, Bedroom, Dining, Entrance and Outdoor.
- Shop structure A (Adel, 11 Dec 2026, after research and samples on the running site): Storage
  is not a room. Entrance replaced it; storage pieces sit in the room where they are used
  (Bookcases in Living, Shoe cabinets in Entrance, wardrobes in Bedroom), and the homepage
  Storage section still gathers them. Textiles (Cushions, Throws, Bed linen) and Decor (Mirrors,
  Lighting, Vases & objects) get sub-categories, created in the admin, so every family has its
  own menu and footer column. The footer's "Shop" column became "More": the groups without
  sub-categories (Mattresses) and the extra links (Made to measure, Sale). Header words
  unchanged. Research and options: https://claude.ai/artifact/L7zYxSehJ9frwvnRJFfszP; on the
  site: https://claude.ai/artifact/UqrCztrzkpptpqHS2v7WwZ.
- Tables and TV units are furniture, inside their rooms: coffee and side tables and TV units in
  Living, dining tables in Dining.
- Two new homepage spots: a Mattresses banner (one photo, one line, a link) and a "For the table"
  section of tableware cards. Proposed placement: the banner after Rooms, "For the table" after
  Storage. Adel picks whether and where from the samples.
- Card captions say what a category holds (e.g. "Sofas, armchairs, TV units"), so the homepage
  shows the full range.
- Product types inside a category (sofas, TV units, plates) come with feature 002; whether they
  are sub-categories or filters is a data model decision for Adel then. Research advises few,
  well-filled categories for about 100 products.

## Homepage look after the phase 4 code review (Adel, 11 Dec 2026)

Picked from samples: https://claude.ai/artifact/Wu75uG4jv3Pu1Hmv8ZaoQc (the review:
https://claude.ai/artifact/C3JezLWdkYDPMrnc37cR4A). Details in `docs/homepage-design.md`.

- Header over the hero: a longer, softer shade that fades out 56 px below the header (B), so
  every header word reaches 4.5:1 on every hero photo, at every screen size.
- The hero and sale slideshows get a small pause button after their bars (B); paused, it shows
  a play button. It is hidden with reduced motion, where nothing moves anyway.
- Footer on laptops from 1001 to 1439 px: the newsletter on top and the link columns in rows of 4
  (B). From 1440 px the newsletter sits beside the links as approved, at most 7 columns to a row;
  more go to a second row under the links. Adel moved the start from 1280 to 1440 px (A, after
  samples: https://claude.ai/artifact/XTaa8ZzKVUWqtR6spXPxtC), so no link wraps onto 3 lines.
- Large card grids (Storage, Textiles & Decor): rows of 3 ending in rows of 2, every row full
  (5 = 3 + 2, 7 = 3 + 2 + 2, 8 = 3 + 3 + 2); one card alone is one wide photo (A).
- For the table with 4 categories: the large card with the other 3 stacked beside it (B). On
  phones a card left alone in a row is full width. From 5 categories, the ones after the first
  three follow the large-grid rows.
- Names inside links are kept as the admin writes them: "Shop Mattresses", "All Furniture",
  "Shop Zamalek" (A). This covers the header menus too.
- The Mattresses banner photo is cropped at its centre (A).

## Choices after the code review of 12 Dec 2026 (Adel, 12 Dec 2026)

Picked from samples: https://claude.ai/artifact/EKspR6uBd9UWcmfbfwnEMB.

- Top bar: no change. Its lines keep rotating every 4.5 s with no pause control, and with reduced
  motion only the first line shows (review C2; a known gap against WCAG 2.2.2, accepted for now).
- A page that fails shows an error page like the 404: inside the header and footer, with "Try
  again" and the link home, in the page's language (A). When the frame itself fails (an invalid
  setting), a quiet page with the wordmark, the message and "Try again" (review C4).
- Browser tab and phone home-screen icon: a light serif "C" (Cormorant Garamond, ink on paper)
  until the logo exists (A). The files are `apps/storefront/src/app/favicon.ico` and
  `apple-icon.png`; the logo replaces both.
- Placeholder product names (Zamalek, Maadi, Heliopolis): no change; they are placeholders until
  the real products of feature 002 (review C15).
- Photo addresses: the full address stays in `category_image.url` (A, no data-model change). The
  final media address (for example `media.` plus the domain) is set before the first real photo
  is uploaded (T214). Should the host ever change, one update rewrites them:
  `UPDATE category_image SET url = replace(url, '<old host>', '<new host>') WHERE url LIKE '<old host>%';`
- A deleted category's photo file is deleted from storage with it (C). A database backup restored
  later brings the category back with a broken photo, which the owner uploads again (review C6).

## Stack

- Monorepo: `apps/storefront` (Next.js 16.5, App Router), `apps/backend` (Medusa 2.23.2),
  `packages/*` (shared types, design tokens). TypeScript everywhere.
- PostgreSQL 16, Redis 7. Tailwind CSS 4. Node 24 LTS, pinned to 24.23.0 (Adel, 5 Dec 2026;
  Node 22 loses support on 30 Apr 2027). Medusa needs Node ≥ 22.22.
- TypeScript 6.0.3 (not 7: typescript-eslint and Medusa's CLI need 6).
- `libphonenumber-js` 1.13.18 in the storefront (Adel, 12 Dec 2026): the country codes of the
  booking drawer's list. Loaded only when a visitor picks "Other countries".
- Tests: Vitest in the storefront and packages, Jest in the backend (Medusa's test runners need
  it), Playwright + axe end to end (Adel, 5 Dec 2026).
- Browser tests (Adel, 11 Dec 2026, after samples:
  https://claude.ai/artifact/TChD269LTFMr8tDPpjFd1r): section pictures leave the pinned header
  out, because in pictures of sections taller than the window the browser draws it at a different
  place from run to run; the header gets its own pictures (over the hero, and solid after
  scrolling). The speed test (LCP) runs first and on its own, one language after the other, on
  every machine as in CI; the other browser tests wait for it.
- `main` is protected on GitHub (Adel, 11 Dec 2026): a pull request merges only when the `ci`
  and `e2e` checks pass on a branch up to date with `main`, admins included; no force pushes or
  deletion. Details in `README.md`.
- Payments: Paymob (Intention API) via a custom Medusa payment provider; HMAC-verified webhook is
  the only thing that confirms a payment.
- Images: Cloudflare R2 through Medusa's S3 file provider (swappable to S3).
- Email: Resend (or SES) with React Email.
- Search: Medusa's built-in search (no search server at ~100 products).

## Hosting

- Oracle Cloud Always Free (Ampere A1 ARM, 2 OCPU / 12 GB) to start.
- Everything in Docker Compose: caddy, storefront, medusa-server, medusa-worker, postgres, redis,
  backup (nightly pg_dump to R2, keep 30 days).
- GitHub Actions builds multi-arch images (arm64 + amd64) to GHCR; the server only pulls.
- Cloudflare DNS/CDN in front. Must stay easy to move to another host (one compose file + one
  `.env` + restore backup + DNS change).
- Staging (Adel, 5 Dec 2026): open to anyone with the link, no password, and tells search engines
  not to index it. It may show Pinterest, brand and free-licence placeholder photos.

## Orders and money

1. Ready-to-ship items (in stock) are paid at checkout. Furniture is an order REQUEST; at
   checkout the customer chooses "Pay deposit now" or "Send request, pay after review".
2. Every request is reviewed by an admin (approve, adjust price/details and send back, or
   decline). If the price changes after a deposit, the difference is settled by payment link.
3. Deposit: default 30%, a store setting; admin can change it per order. The order stores the
   amount actually requested.
4. Admin "Request deposit" / "Request balance" creates a Paymob link tied to the order and sends
   it by email and WhatsApp. Showroom cash/card payments are recorded manually.
5. Balance can be paid in cash on delivery; delivery team records it; order closes when paid.
6. Order flow: request → admin review → deposit link → deposit paid → in production → balance
   link → balance paid → delivered. Unpaid links expire; admin can resend.
7. E-receipts (Egyptian Tax Authority) are handled outside the site.

## Products

- Standard sizes and fabrics are product options → Medusa variants.
- NO custom fabrics. Custom SIZE only. Price grows with size:
  `custom price = nearest standard size price × (custom main dimension ÷ standard main dimension)`.
  Smaller than standard keeps the standard price.
  Example: 220 cm sofa at EGP 68,000, custom 242 cm → EGP 74,800.
- One shared fabric/finish library (photo, name, price difference); each product selects which
  library fabrics it offers.
- Lead time per product (weeks), shown on the product page.
- Each product has a delivery class: parcel (courier, e.g. Bosta) or furniture (own truck /
  freight, with assembly).

## Customers

- Guest checkout with mobile number required; account optional (email or mobile).
- Egyptian address fields: governorate, city/area, street, building, floor, apartment, landmark,
  mobile.
- Wishlist: signed-in customers only.
- Product reviews: verified buyers with a delivered order only; admin approves each before it
  shows.
- WhatsApp button on the site.
- Newsletter sign-up in the footer (Adel, 5 Dec 2026). In feature 001 it checks the email and
  shows a thank-you but saves and sends nothing. It becomes fully working (sign-ups saved, emails
  sent) in the first feature that adds email sending, currently 003.
- Free design consultation booking (showroom, home or video), handled in the admin.
- The booking drawer's mobile takes numbers from outside Egypt (Adel, 12 Dec 2026): the "+20"
  before the field is a country code list, Egypt first and picked, then Saudi Arabia, the UAE,
  Kuwait, Qatar, Bahrain, Oman, Jordan, Lebanon, the UK, the USA, Canada, Germany, France and
  Italy, then "Other countries". Picking it loads every other country, on demand, and lists them
  by name under "Other countries" (first approved as "Another country", a place to type the code;
  Adel changed it the same day). Their codes come from the `libphonenumber-js` library; the names
  are the browser's own. Egyptian numbers keep their own check; a number from another country is
  checked by its length: 8 to 15 digits with the country code, and a length its own country uses
  (Adel, 12 Dec 2026; Saudi Arabia's 9 digits, not 6 or 12). The countries' lengths come from the
  same library, loaded when a number from outside Egypt is sent; they cover every kind of number
  in the country, not only mobiles. The field takes no more digits than a number can have (Adel,
  12 Dec 2026): 10 for Egypt, plus what people write before them (the 0 they dial, 20, 0020), and
  the longest number of another country once it is picked. The field keeps digits only (Adel, 12
  Dec 2026, option A): letters, symbols, spaces and "+" are dropped as they are typed or pasted,
  Arabic digits become Western ones, and phones show the number keypad; the country code comes
  from the list. A wrong number gets one message for every country, Egypt included: "Please enter
  a valid mobile number." (Adel, 12 Dec 2026). Whether checkout takes foreign mobiles is a
  question for feature 003.

## Delivery

- Zone pricing per governorate (27 governorates). The actual fee rule is NOT decided yet
  (decide later); build so any rule fits.

## Admin / content

- Homepage content (hero slides, sale banner, top-bar line, "Picked for you") edited on a content
  page in the Medusa admin; section order and design stay in code.
- The sale's end date is optional (Adel, 5 Dec 2026). When it is set and that day has ended
  (Egypt time), the sale banner and the top bar's sale line are removed; with no date both stay
  until changed, with no date text.
- Categories (groups and rooms) and collections are added, edited, reordered and hidden from the
  admin (Adel, 5 Dec 2026). The storefront MUST NOT hard-code them: homepage sections, navigation,
  footer and category pages show whatever the admin defines, in its order, with photo and
  English + Arabic names, and layouts adapt to any count. The 10 seeded categories (see Shop
  structure) are only a starting set.
- How they are stored (Adel, 5 Dec 2026; details in `specs/001-store-foundation/data-model.md`):
  - Arabic names and captions use Medusa's Translation Module (`ar-EG`); the caption is the
    category description.
  - Photos go in a small `category_media` module, with an upload button in the admin.
  - The homepage section is stored in `metadata.home_section`, picked from a list in the photo
    panel (Adel, 11 Dec 2026). Collection order and visibility are stored in `metadata.rank` and
    `metadata.hidden` (from feature 002, below).
  - The rooms are child categories of Furniture. The Storage section's cards are child
    categories of the rooms they belong to: Bookcases in Living, Shoe cabinets in Entrance
    (shop structure A, 11 Dec 2026; was children of Storage).
  - Governorate Arabic names and ISO codes are stored in the service zones' metadata.
  - The photo panel sits on the category's page in the admin, at the top of the right column,
    beside the category's details (Adel, 12 Dec 2026, option A of
    https://claude.ai/artifact/LHgBPijZvqVxhfo24uF6pE).
- Placeholder categories (Adel, 12 Dec 2026): the categories keep the placeholder photos,
  captions, Arabic names and homepage sections that the placeholder catalogue script loads
  (`pnpm --filter backend placeholder-catalogue`), with the 11 child categories of shop structure
  A, until Casamia's own photoshoot; the owner changes any of them in the admin.
- Data structures review before phase 5 (Adel, 11 Dec 2026, https://claude.ai/artifact/AyqcFJemL9RoiCJDSEkM4M):
  the data model stays as approved on 5 Dec, with the photo's alt text as two fields (English,
  Arabic). Collections (reading them, their photo link, order and visibility) and the "N pieces"
  counts on cards wait for feature 002: no approved design shows collections yet, their first
  use (Picked for you) needs products, and before products every count is 0.
- Backend down (Adel, 5 Dec 2026): the storefront uses its last saved copy of the categories and
  collections; with no saved copy it leaves those cards and links out and shows every other
  section. It never keeps its own list of categories.
- Every product page shows the list of that product's approved reviews (verified buyers only,
  each approved by an admin). Built with the product page (feature 002 catalogue) and the
  reviews module. How reviews are stored is a data model decision for Adel.
- Homepage gets a customer reviews section (Adel, 5 Dec 2026). It shows approved reviews from
  verified buyers (same rules as product reviews); the admin picks which ones appear. Placement:
  just before the footer, after the showroom (Adel). Look: Adel chooses from options. Until real reviews exist it uses placeholder reviews
  behind the content layer.
- Admin extras: order review widget, deposit/balance buttons, production stages, delivery
  scheduling, consultation bookings, fabric library, staff roles (owner, sales, workshop), reports.

## Payments display

- No payment banner on the homepage.
- Footer bottom shows small monochrome outlined badges: Visa, Mastercard, meeza, Apple Pay, valU.
- Top bar lines include "Pay in installments with valU" and "No payment until we review your
  order".
- An installment line under product prices ("or EGP 4,000/month with valU") may be added later.
- Paymob methods to check on the account: cards (Visa, Mastercard, Meeza), Apple Pay, wallets,
  valU, Souhoola, Sympl, Forsa, Halan, bank installments, Aman/kiosk.

## Still open

- Delivery fees rule.
- Domain name, WhatsApp number, showroom address and opening hours.
- Logo (later, with Claude). Real product photoshoot replaces all mockup photos before launch.
