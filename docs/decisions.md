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
- Storage beside the rooms (Adel, 16 Dec 2026, https://claude.ai/artifact/RmTSUEibKvE9DUFq8pf6Z3#bookcases;
  changes shop structure A): Living has no Bookcases section. Furniture has a Storage category after
  the rooms, holding Bookcases and Shoe cabinets, which left Living and Entrance with their pieces.
  Storage is in the menus and the footer; the homepage's Rooms still shows the five rooms, and
  Bookcases and Shoe cabinets are in its "For every corner of the home" band (since 16 Dec 2026). Like Bookcases before, Storage is made in the admin (the
  placeholder catalogue adds it for development); the seed's 10 starting categories are unchanged.
- Desktop menu with any number of groups and rooms (Adel, 15 Dec 2026, after the code review,
  "anything is fine for now", so the recommended A for both): up to 8 rooms share a line, with
  narrower cards as they grow in number; more wrap and the panel scrolls inside; and the header
  words wrap onto a second line when they do not fit. Samples:
  https://claude.ai/artifact/6QHX6VtmRQKrbwN6VycHVj. That pick's one card size from the start edge
  gave way on 16 Dec 2026 to one whole piece for each room on one solid colour, every group in the
  middle (menu A, https://claude.ai/artifact/9t6Fx5RFGyQtMF9wEHeZNn), on the phone menu too; each
  room's piece is its first in the Shop order.
- Tables and TV units are furniture, inside their rooms: coffee and side tables and TV units in
  Living, dining tables in Dining.
- Two new homepage spots: a Mattresses banner (one photo, one line, a link) and a "For the table"
  section of tableware cards. Proposed placement: the banner after Rooms, "For the table" after
  Storage. Adel picks whether and where from the samples.
- Card captions say what a category holds (e.g. "Sofas, armchairs, TV units"), so the homepage
  shows the full range.
- Product types inside a category (sofas, TV units, plates) come with feature 002 as
  sub-categories (Adel, 15 Dec 2026, option A, https://claude.ai/artifact/SJvHw2Sws7y6JBSnedNw3F#q1):
  the owner adds them under a room or group in the admin, as Bookcases and Cushions are added
  today, each with its own page, count and place in menus; products have no separate type field.
  Research advises few, well-filled categories for about 100 products, so the owner adds a
  sub-category only where there are enough pieces.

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
- Messages: WhatsApp and email, no SMS (question 17; Adel, 15 Dec 2026, option A,
  https://claude.ai/artifact/CDQD2mgniSXeUYMAXs9Xrp). Sign-in codes and order updates go on
  WhatsApp through Meta's own WhatsApp Business Platform (Cloud API, no provider in between;
  about $0.0036 a message in Egypt), and every order update also by email. A customer whose
  number has no WhatsApp signs in with an email link.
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
- The domain is bought before production, not now (Adel, 13 Dec 2026): staging uses the
  temporary `sslip.io` name until then.
- Two web addresses, not three (Adel, 13 Dec 2026, option B, the usual Medusa setup; review of
  12 Dec 2026, P1): the shop, and one backend address (for example `admin.<domain>`) that serves
  both the admin dashboard at `/app` and the API, as on a developer's computer. The bare backend
  address takes you to `/app`. Same-site, so no cross-site sign-in settings and no T208.
- Alerts (Adel, 13 Dec 2026): a free outside service (Healthchecks.io or similar) emails Adel
  when a nightly backup does not run, and an outside uptime check emails him when the site or
  the backend stops (phase 6, T215). Both are set up once the domain is bought, with the final
  photo address (T214), not on the temporary staging address (Adel, 15 Dec 2026).
- R2 backup storage (Adel, 15 Dec 2026, option A): Adel creates the backup storage space and
  its key himself, from a short step list the agent writes, at the start of phase 7, in one
  sitting with the photo storage. The 4 values go only in the server's `deploy/.env`, never in
  the code or in chat (T188).
- Oracle stays totally free (Adel, 15 Dec 2026): Free Tier only, never Pay As You Go, only
  Always Free resources. Staging runs in the home region, Saudi Arabia West (Jeddah), with the
  full 2 OCPU / 12 GB. Adel keeps the 12 GB and accepts that Oracle may stop the quiet staging
  server as idle; he then presses Start in the console, and nothing is lost.
- Free services only, for now (Adel, 2 Jan 2027). The repository stays public, as its checks are free only then. The live
  shop is planned on a free Oracle server too, as staging is (for Adel's review).

## Orders and money

Checkout follows ariika.com (Adel, 13 Dec 2026: points 1, 2 and 4 of the comparison). Ariika
offers the same payment choices for every product, at the full price, with no deposit and no
review. This replaces the earlier rules for standard pieces: an order request reviewed before
any payment, and a 30% deposit paid online or after a review call.

1. One checkout for every product, furniture and in-stock pieces alike: "Pay online" (cards,
   Apple Pay, wallets, and installments with valU, souhoola and seven, through Paymob) or "Cash on delivery". The
   customer pays the full price either way: online at checkout, or in cash to the delivery team,
   who records it; the order closes when paid.
   Like Ariika, "Cash on delivery" shows a note (Adel, 13 Dec 2026, option A revised,
   https://claude.ai/artifact/3L4PLUJdDF6FTEGkdMegi3): "In some cases, a payment is needed to
   proceed with your order. If this applies to yours, we will call you." / "في بعض الحالات يلزم
   الدفع لمتابعة الطلب. إذا كان هذا ينطبق على طلبك، سنتصل بك." For such an order the team calls,
   then requests the payment (Paymob link by WhatsApp and email, or at the showroom); the order
   waits until it is paid. The note is fixed in the code (Adel, 13 Dec 2026). Which orders need
   it: the team decides each order, custom sizes included, with no fixed rule (Adel, 13 Dec
   2026, option A, https://claude.ai/artifact/54CTHtnfak635XSijySL52). The amount is 30% by
   default, a store setting the team can change for an order.
   An order paid online is placed only once Paymob confirms the payment: a declined or abandoned
   payment leaves no order, and the shopper is back at checkout with the bag and details kept, to
   try again or choose cash on delivery (Adel, 24 Dec 2026, option A,
   https://claude.ai/artifact/33xnYFn1a9zRCxhuBHRjZK). While the shopper is on Paymob's page (at most
   30 minutes) the bag can't change and its pieces and code's use are set aside, so the order is
   exactly what was paid for (Adel, 24 Dec 2026, data model D33 A,
   https://claude.ai/artifact/EruRyVdBqBBsXi6T4mVSBq). The hold also keeps the checkout's language,
   and Paymob's attempt keeps the secret that opens its page, so "Return to payment" opens the same
   page (Adel, 24 Dec 2026: the best practice, as Medusa's own Stripe connection does).
   Paymob confirms a payment by its signed message, or, when that message is lost, by its own
   answer when the shop asks it with its secret key; the page the shopper comes back to never
   marks anything paid (Adel, 24 Dec 2026, option B,
   https://claude.ai/artifact/PnZmQZrtLZr6cn5Lf9pRYY; constitution 2.1.0).
2. Standard pieces have no deposit and no admin review before paying: a placed order goes to
   production (made to order) or to delivery (in stock).
3. Custom-size pieces are paid like any other piece (Adel, 13 Dec 2026): the team may ask for a
   payment before a cash-on-delivery order proceeds (1). "Request payment" creates a Paymob link
   tied to the order and sends it by email and WhatsApp. Until the Meta account sends WhatsApp by
   itself, the email goes out by itself and the order panel's "Send on WhatsApp" opens the team's
   own WhatsApp with the message and link ready, to the order's mobile, plus "Copy link" (Adel,
   24 Dec 2026, option A, https://claude.ai/artifact/SfLyrWu68SbEuovxYcQAYz).
4. Showroom cash or card payments are recorded on the order by hand. If an order's price
   changes, the difference is settled by a payment link.
5. Order flow, standard pieces: placed (paid online, or cash on delivery) → in production (made
   to order) → delivered, cash collected if not paid online.
6. Not taken from Ariika (point 3): an expected delivery date on each product and its
   cancellation rule (72 hours for a full refund, 7 days for half, then none). The product page
   keeps its lead time in weeks (tech-spec, Product model).
7. E-receipts (Egyptian Tax Authority) are handled outside the site.
8. Order model (review R2; Adel, 13 Dec 2026, option A,
   https://claude.ai/artifact/X7yBJ4PACwSCEpJ4phTowj; kept when following Ariika): an order is a
   real Medusa order from the moment it is placed, not a Medusa draft order. One Orders list with
   filters; every payment is on that same order, under one order number; a cancelled order stays
   in the list as Cancelled.
9. Rounding (question 10, review #3; Adel, 15 Dec 2026, option A,
   https://claude.ai/artifact/2TsFKRDc2mTNVTLxUke9ir): every price the site works out (a custom
   size, a percentage sale, a payment the team asks for) is rounded to the nearest whole pound,
   50 piasters and up rounding up, when it is worked out; that rounded amount is both shown and
   charged. Examples: custom sofa 83,657.89 → EGP 83,658; 15% off EGP 47,990 = 40,791.50 →
   EGP 40,792; 30% of EGP 83,658 = 25,097.40 → EGP 25,097. Prices typed in the back office are
   whole pounds.
10. VAT (question 11, review #1; Adel, 15 Dec 2026, option A,
    https://claude.ai/artifact/RWf6NyULTMD7tkBj6N2np3): prices include Egypt's 14% VAT, like
    Ariika, and the site says so: "VAT included" under product prices, and "Includes EGP 8,535
    VAT (14%)" under the checkout total (EGP 68,000 sofa + EGP 1,500 delivery). Delivery fees
    include VAT too. Adel's reason: each order carries its VAT, clear for the tax authority. The
    order keeps the exact VAT (with piasters); pages show it rounded to the pound (9). E-receipts
    stay outside the site (7).
11. Cancellations (question 15, review R4; Adel, 15 Dec 2026): every cancellation is a request
    that the team reviews first; nothing is cancelled automatically. The customer asks from the
    order page ("Ask to cancel") or on WhatsApp. The cancellation policy page (its own link in the
    footer's Help column, Adel, 15 Dec 2026) states the guide the team follows
    (option A, https://claude.ai/artifact/FoW2s7M1W2gBMKddKgJZHG): before production starts, a
    full refund; once production has started, up to 30% may be kept to cover work done and the
    rest is refunded. The team may keep less or nothing, never more. Final wording: Adel's lawyer.
    Refunds go back the way the money came (Paymob to the same card or wallet; cash by bank
    transfer). Returns after delivery (14 days) are the returns policy.
12. Returns (feature 005; Adel, 26 Dec 2026, option B,
    https://claude.ai/artifact/3PcwuybsPP1dVDs685U99k): within 14 days of delivery a customer may send
    back a piece sold from stock without a reason. A piece made to order, in a standard or a custom
    size, comes back only when it is faulty, damaged or not what was ordered (30 days). The product
    page and checkout say so before the customer orders. Every return is a request the team reviews.
    Egypt's Consumer Protection Law (181 of 2018) exempts pieces made to the customer's own
    specifications but is not clear on standard sizes made to order: Adel's lawyer must agree before
    launch, with the returns policy (feature 006); if not, only custom sizes keep the exception.
    The trip back (Adel, 26 Dec 2026, option A, https://claude.ai/artifact/T6RQ1Zr5EFg74ATjS5yVno): when
    the customer changed their mind, they pay for collecting the piece, the same as delivery to their
    governorate, taken off the refund and shown before they ask; bringing it to the showroom is free,
    and the first delivery's fee is not given back. When a piece is faulty, damaged or not what was
    ordered, Casamia pays for everything.

## Products

- Standard sizes and fabrics are product options → Medusa variants.
- NO custom fabrics. Custom SIZE only. Price grows with size (Adel, 13 Dec 2026, option B,
  https://claude.ai/artifact/QQFrWWfLD45q3dvhCt2fm5): between two standard sizes the price moves
  in a straight line from one standard price to the other (sofas; mattresses below) (220 cm at EGP 68,000 and 260 cm at
  EGP 80,000 → 240 cm costs EGP 74,000); smaller than the smallest standard size keeps its
  price; bigger than the biggest scales its price
  (`biggest standard price × custom size ÷ biggest standard size`). With one standard size:
  220 cm at EGP 68,000, custom 242 cm → EGP 74,800. Was: scale the nearest standard size, which
  left a tie and a price jump halfway between two sizes.
  Custom sizes are set up as size rules (Adel, 15 Dec 2026, option A,
  https://claude.ai/artifact/UaccNVjfCxx9Tk5YdNNQjc): a "Custom size rules" page in the back
  office lists the rules (name, the sides the customer sets, how the price moves, smallest and
  biggest per side), and each product picks one rule or None, so any sofa or mattress may take
  custom sizes or not. To start, two rules, Sofa and Mattress (custom sizes on sofas and
  mattresses: Adel, 13 Dec 2026); a new kind is a new rule, with no code, when it is priced like
  one of the two. The two price methods stay in code. Data model approved (Adel, 15 Dec 2026,
  https://claude.ai/artifact/KLURg5z5TJ7crPzWYUyWoT), built in features 002/003: a small module
  with one table `custom_size_rule` (`id` prefix `csrule`, `name` (back office only), `measure`
  area | volume, `price_method` next_size_up | straight_line, `width_min_cm`, `width_max_cm`,
  `length_min_cm`, `length_max_cm`, `height_min_cm`, `height_max_cm` (whole cm; height empty for
  area), timestamps); a module link product → rule (many products to one rule, option A), and a
  rule in use can't be deleted (the page says how many products use it). Standard sizes are the
  variants' own `width`, `length`, `height` and prices; a product can pick a rule only when every
  variant has the sides it needs; with another option (such as firmness), the standard sizes are
  the variants with the same value. The order line keeps line-item `metadata.custom_size`
  (`rule_id`, `rule_name`, `width_cm`, `length_cm`, `height_cm`); the server works out the unit
  price, never the browser. Different sofa limits (a two-seater, a corner sofa) are separate
  rules: a rule holds the smallest and biggest size, so a new piece reuses the rule of another
  piece of its kind, or gets a new rule with its own limits (Adel, 15 Dec 2026: "I may reuse this
  rule for another Sofa"; no data change). Standard sizes may have fractions (220.5 cm), kept as
  typed and never rounded; custom sizes stay whole cm. Every new product choice can be ordered
  with no stock ("Allow backorder" ticked automatically); the owner unticks it for a one-off
  piece (Adel, 16 Dec 2026, https://claude.ai/artifact/ABMusNweBoWPKKoGwSh2BD).
  Sofa rule: "size" is the volume, length × width × height (option C,
  https://claude.ai/artifact/Jn99LU4xkwUw29D7FYhtw8; research found makers pricing by one main
  measurement, and Adel chose volume; the examples above change only the length), priced on the
  straight line above. Example with one standard size: 220 × 95 × 80 cm at EGP 68,000, custom
  242 × 100 × 85 cm → 68,000 × (242 × 100 × 85) ÷ (220 × 95 × 80) = 83,657.89 → EGP 83,658
  (rounded to the nearest pound, Orders and money 9). It starts with length 130–320 cm, width
  (seat depth) 75–120 cm and height 65–100 cm (Adel, 15 Dec 2026, option A,
  https://claude.ai/artifact/DpkxcXommi6GHLcxyyA6Ks), editable in the back office.
  Mattress rule: "size" is the area, width × length; the thickness stays the model's. No
  straight line: areas are compared with the mattress's standard sizes (Adel, 13 and
  15 Dec 2026, option B, https://claude.ai/artifact/BUonpDivJCkLDc6zWZpu6Z): up to the smallest
  standard area → the smallest's price; between two → the price of the next standard size up
  (160 × 200 cm at EGP 20,000 and 180 × 200 cm at EGP 24,000 → 170 × 200 cm costs EGP 24,000);
  over the biggest → `biggest price × area ÷ biggest area` (180 × 200 cm at EGP 24,000 →
  200 × 210 cm costs EGP 28,000). Example (120 × 200 at 15,000, 150 × 190 at 17,500,
  160 × 200 at 20,000, 180 × 200 at 24,000): 130 × 195 = 25,350 cm² → next up 150 × 190
  (28,500 cm²) → EGP 17,500. Each side is 70 to 300 cm (Adel, 15 Dec 2026: 300 × 300 cm
  replaces "nothing bigger than the biggest standard size" of 13 Dec; 70 cm, option B,
  https://claude.ai/artifact/GGZEAQVAAC18yJ9G5shifw, stops a typo such as 16 for 160 being
  priced and ordered); outside that the page shows no price and offers WhatsApp. The limits are
  editable in the back office, in the Mattress rule, one pair for every mattress that uses it
  (option B, same link); a mattress with other limits uses another rule (Adel, 15 Dec 2026).
  On a mattress page the customer sets width and length with two sliders, 70 to 300 cm in 1 cm
  steps, with no typed box and no ticks (Adel, 15 Dec 2026, option A,
  https://claude.ai/artifact/AUef5qPdfCX9RN2J1VbtLU; ticks were tried and dropped); the price
  updates as they move. Every standard size has its length, width and height (Medusa variant
  fields).
  On a sofa page: three sliders (length, depth, height) under a line drawing of a sofa that marks
  the side being changed (Adel, 17 Dec 2026, option C,
  https://claude.ai/artifact/LR9JMcp4UFfoCZZqusUg4E). "Depth" is the shop's word for a sofa's
  width, so nobody takes it for the length. On both, the sizes row ends with a "Custom size" box
  that opens the sliders. A slider at its smallest or biggest size shows "Need a bigger or smaller
  size? Ask us on WhatsApp" under it (Adel, 17 Dec 2026, option A,
  https://claude.ai/artifact/J5y1J5i9m2CmDEki8LFW6D); a size outside the limits, from an old link,
  shows no price and "Ask on WhatsApp" in place of "Add to bag".
  While the next price is on its way (about a third of a second), the last one stays at 40%, as
  built (Adel, 20 Dec 2026, option A, https://claude.ai/artifact/GxVUEMBmxjUeMc9C68fJsv): the
  accessibility tests check the page once the price has arrived; that faint moment (contrast 2.45)
  is accepted.
- One shared fabric/finish library (photo, name); each product selects which library fabrics it
  offers. Each size in each fabric is a variant with its own price, typed by the owner; the
  library holds no price difference (Adel, 15 Dec 2026, his own answer to
  https://claude.ai/artifact/SAMma4D7mH2epqNdpsZyQt, closest to option C: "Each variant by
  fabric has its own price"). A custom size in a fabric is worked out from that fabric's standard
  sizes (Sofa rule: 220 cm velvet EGP 75,000 and 260 cm velvet EGP 87,500 → 240 cm velvet
  EGP 81,250).
- Lead time per product (weeks), shown on the product page.
- Each product has a delivery class: parcel (courier, e.g. Bosta) or team (own truck /
  freight, with assembly). Stored as `team`, not `furniture`, so it never reads as the Furniture
  category (Adel, 16 Dec 2026).
- Code review of the catalogue (Adel, 16 Dec 2026, "A + B now, before Phase 3";
  https://claude.ai/artifact/BJ6N4fvnYLUyxHoV3RjwGc): the shop reads its copies of the catalogue
  again in the background, so no visit waits for a read; it asks only for the fields it uses; a
  product in the shop is checked on every change (FR-005), not only when it is published; new
  choices get "order while out of stock" in one update, not one background job each. The four
  questions that change the data model wait for him, one at a time.

## Customers

- Guest checkout with mobile number required; account optional (email or mobile). Signing in
  with a mobile sends a code on WhatsApp; without WhatsApp, an email link (Adel, 15 Dec 2026).
  Feature 003 builds the email link only (Adel, 20 Dec 2026, option B "Email now, WhatsApp later",
  https://claude.ai/artifact/Ahf9Q32e4FNdVwGRLfbqQ9): customers sign in with a link sent to their
  email, and order updates go by email. Signing in with a mobile (a code on WhatsApp) and order
  updates on WhatsApp are added once the Meta WhatsApp Business account is ready, with no change
  for existing accounts.
- Egyptian address fields: governorate, city/area, street, building, floor, apartment, landmark,
  mobile. Checkout asks for one mobile only, used for the order, its messages and the delivery
  team, and it may be from another country (Adel, 20 Dec 2026, his own answer to
  https://claude.ai/artifact/GForq1MZMHmwqk9JGxNW86: "Only keep one number, which may be a foreign
  number as well"): the booking drawer's country list and checks; no second "mobile to call on
  delivery".
- Wishlist: signed-in customers only.
- Product reviews: verified buyers with a delivered order only; admin approves each before it
  shows.
- Reviews, as built in feature 002 (Adel, 19 Dec 2026, from samples,
  https://claude.ai/artifact/VdRa5fS2j9DACuk1Xbquy1): on a product's page a list under the piece,
  before its looks: the title and count on the start side, every approved review newest first, the
  text in the large serif with the name and date under it, no stars (option A). The admin "Reviews"
  page has tabs (Waiting, Approved, Rejected) with buttons on each row (option A). The texts of both
  are in code, the admin's in English only. A rejected review can be approved later (question 3,
  option A); never back to waiting. The homepage keeps its look and its placeholders until a review
  is switched "On homepage". Deleting a product deletes its reviews, as it deletes its look pins
  (Adel, 19 Dec 2026). The placeholder catalogue's sample reviews each come from a sample order
  (sample-review@casamia.test); those orders show under Orders, which is fine (Adel, 19 Dec 2026).
- WhatsApp as a link in the footer's Contact column, not a floating button (Adel, 13 Dec 2026: its logo is not premium).
- Newsletter sign-up in the footer (Adel, 5 Dec 2026). In feature 001 it checked the email and
  showed a thank-you but saved and sent nothing. Feature 003 made it work (Adel, 24 Dec 2026, from
  samples, https://claude.ai/artifact/EYnqKXwd3VVxpxDrA98ZaQ, all A): sign-ups are saved, a new or
  a known address gets the same thank-you, and a "Welcome" email in the page's language ends with
  a one-click unsubscribe. The link opens the shop's page, which unsubscribes as it opens, so mail
  scanners that open links unsubscribe no one. Signing up again later sends a new welcome. The back
  office's "Newsletter" page lists every address as Subscribed or Unsubscribed, with "Download
  CSV" of the subscribed ones.
- Free design consultation booking (showroom, home or video), handled in the admin. Several can be
  held at the same time, up to a number the owner sets in the admin; a time closes when that many are
  confirmed (feature 005; Adel, 26 Dec 2026, option B,
  https://claude.ai/artifact/7n3wRZSLa93oZ3gWuJ3iX8).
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
  a valid mobile number." (Adel, 12 Dec 2026). Checkout takes foreign mobiles the same way
  (Adel, 20 Dec 2026, Customers above).

## Delivery

- Zone pricing per governorate (27 governorates): each governorate has its own delivery fee
  (Adel, 13 Dec 2026). One fee per governorate for every order, furniture and small items alike,
  however many items it holds (Adel, 15 Dec 2026, https://claude.ai/artifact/6RsWUCNkxWnvvyevSMU6NY:
  "Each governorate has a fee"). The amounts are typed in the back office (Medusa's delivery
  prices), needed by checkout in feature 003. When delivery is free is decided later (Adel,
  15 Dec 2026).
- One order, one delivery (feature 005; Adel, 26 Dec 2026, option A,
  https://claude.ai/artifact/M4GXs4ybdjCLN7HNV1rTAa): a piece that is ready waits for the made-to-order
  pieces of the same order, and everything arrives together; checkout says so. A customer in a hurry
  places two orders.
- Free-delivery offers (Adel, 20 Dec 2026, with the feature 003 data model): the owner can offer
  free delivery when the order exceeds a set amount, or under other conditions he sets in the back
  office. An offer's conditions, each optional (option B,
  https://claude.ai/artifact/EmrLy5upYJgnq34TPvgRkb): a minimum order, the governorates it covers,
  start and end dates, a code (without one it applies by itself), and the categories or
  collections whose pieces it covers. A bag that mixes pieces (rule B,
  https://claude.ai/artifact/P8LzFG6H9QrjRFonz9PsM7): an offer with categories or collections
  applies only when every piece in the bag is from them and the bag reaches the minimum; a sofa
  in a bag of textiles means the normal fee. Example: textiles from EGP 5,000 and mattresses from
  EGP 20,000 are two offers (to cover pillows with a mattress, the mattress offer ticks Textiles
  too). If several offers fit, delivery is free. The minimum counts the pieces after any coupon
  discount. An offer without a code works with a coupon code; an offer with a code is the order's
  one code.

## Admin / content

- Homepage content (hero slides, sale banner, top-bar line, "Picked for you") edited on a content
  page in the Medusa admin; section order and design stay in code.
- The sale's end date is optional (Adel, 5 Dec 2026). When it is set and that day has ended
  (Egypt time), the sale banner and the top bar's sale line are removed; with no date both stay
  until changed, with no date text.
- Product sales (Adel, 15 Dec 2026, https://claude.ai/artifact/SJvHw2Sws7y6JBSnedNw3F#q2, "don't
  complicate things"): each product has its own sale amount (a sale price or a percentage off),
  and the Sale page lists the pieces on sale. The top bar's sale line and the homepage's sale
  section stay advertising the owner writes on the content page, as above; nothing on them is
  worked out from product prices.
- Coupon codes (feature 003; Adel, 20 Dec 2026, option A "Sale pieces included",
  https://claude.ai/artifact/5fewVhwYmHpZL1G7L2aUNW): a code takes its money off every piece in
  the bag at the price the bag shows, sale prices included, so a sale piece may get both
  discounts (15% sale, then a 10% code: about 23.5% off). One code per order; never on delivery.
- Staff roles and money (feature 005; Adel, 26 Dec 2026, option A,
  https://claude.ai/artifact/DmHcHmup2ccw5HqEqZxDkA): only the owner sends a refund, cancels an order
  with money paid or removes a recorded payment. Sales asks for and records payments, cancels orders
  with nothing paid, and accepts and receives returns. The workshop does none of it, and sees no
  customer details or prices.
- Staff roles and the catalogue (feature 005; Adel, 26 Dec 2026, option A,
  https://claude.ai/artifact/Xxp4Z5XJGXCGzs3WZvri98): sales changes the stock numbers only; products,
  photos, prices and sales are changed by the owner alone.
- Signing in to the back office (feature 005; Adel, 26 Dec 2026, option C,
  https://claude.ai/artifact/Wie1EDq4TkBXsJHbcy8i8n): a password only, for every role, with no code from
  the phone. After 5 wrong passwords in a row, signing in to that account pauses for 15 minutes.
  The link for a new password works once and for 15 minutes (Adel, 26 Dec 2026, with the data model).
- Back office data model (feature 005) approved (Adel, 26 Dec 2026,
  https://claude.ai/artifact/5RwFadymLWxXwFgey89nup): the recommended option in each: a
  list of people with their roles that only the owner changes, a progress record beside each order, a
  line for every change with who made it, the homepage's content saved part by part, our own return
  requests; what the customer was told about each piece stays on the order. Details in
  `specs/005-back-office/data-model.md` (D36–D43).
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
  - The rooms are child categories of Furniture, and so is Storage. The homepage Storage section's
    cards, Bookcases and Shoe cabinets, are child categories of Storage (Adel, 16 Dec 2026; they
    were in Living and Entrance from 11 Dec).
  - Governorate Arabic names and ISO codes are stored in the service zones' metadata.
  - The photo panel sits on the category's page in the admin, at the top of the right column,
    beside the category's details (Adel, 12 Dec 2026, option A of
    https://claude.ai/artifact/LHgBPijZvqVxhfo24uF6pE).
- Placeholder categories (Adel, 12 Dec 2026): the categories keep the placeholder photos,
  captions, Arabic names and homepage sections that the placeholder catalogue script loads
  (`pnpm --filter backend placeholder-catalogue`), with its 12 child categories (Storage added on
  16 Dec 2026), until Casamia's own photoshoot; the owner changes any of them in the admin.
- The seed sets up the starting categories, delivery zones and Arabic names only once per
  database (Adel, 13 Dec 2026, option B; data model review #5, code review C11): its first run
  saves `seeded_at` (the date) in the store's metadata, and later runs only make sure the owner's
  login, the shop's API key, the Egypt region and the workshop exist. So a category, zone or
  Arabic name the owner deletes never comes back (T216).
- Staging has the example catalogue (Adel, 18 Dec 2026; until then it had only the seed, his
  choice of 13 Dec 2026): the placeholder catalogue was loaded there once, after the seed, so the
  owner can try the shop with products, photos, collections and looks. The owner deletes or
  replaces any of it in the admin. The placeholder catalogue stays a development tool: its photos
  are not copied into the backend image (T210), so `deploy/README.md` lends them to that one run.
- Catalogue data model (feature 002) approved (Adel, 15 Dec 2026, https://claude.ai/artifact/KaApEdyFWoonwW7WFyY1VM): the recommended
  option in each of D7–D16 (`specs/002-catalogue/data-model.md`): a `product_detail` module (lead
  time, delivery class, care notes); photo alt text in image metadata; the fabric library as
  Medusa's shared "Fabric" option; colour and material filters as product tags; one shop order for
  every page; Medusa's collections as they are (one per product; "Picked for you" is a marked
  collection); a "% off" helper on price lists; `look` and `review` modules; the swatch product at
  the web address `fabric-swatches`.
- Data questions from the catalogue code review (Adel, 19 Dec 2026,
  https://claude.ai/artifact/MopXd3HUadUupRENXnSzjm): the making time stays a decimal number that
  must be whole weeks, set per product by the owner (1A); the store remembers the fabric library's
  id in its metadata (`fabric_option_id`), so renaming the "Fabric" option in Settings is safe
  (2A); fabric photos keep their own read, `GET /store/fabrics` (3A); the catalogue is still read
  whole in each language, prices included (4A).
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
- Admin extras: a "Request payment" button for cash-on-delivery orders that need a payment
  first (Orders and money 1; built with Paymob in feature 004: question 14, review R1, Adel,
  15 Dec 2026, option A, https://claude.ai/artifact/UzCs8vyYHL4rX6iKHGe5ZB), production stages, delivery
  scheduling, consultation bookings, fabric library, staff roles (owner, sales, workshop), reports.

## Payments display

- No payment banner on the homepage.
- Footer bottom shows small monochrome outlined badges: Visa, Mastercard, Apple Pay, valU,
  souhoola, seven. The installment companies were added (Adel, 15 Dec 2026, option A,
  https://claude.ai/artifact/9wygqpGqkD4m8sLPs5gZkN). Every badge is the
  company's logo in one colour, not its name (option A,
  https://claude.ai/artifact/9Ge8ZTB5UU5rdzzrxuN8i7). meeza is switched off (Adel, 15 Dec 2026);
  its logo stays in the code. On phones (below 640 px) the badges are a little smaller, so all
  six stay on one line (option 2A, https://claude.ai/artifact/R3QT3CH9TdTzjQCgzYreqi). Paymob
  connects all of them (also Sympl, Forsa, Halan); show only those the Paymob account offers.
- Top bar lines: delivery, workshop and "Bring it home today, pay in installments" / «خذها إلى
  بيتك اليوم وادفع بالتقسيط», general with no company named (Adel, 15 Dec 2026, option 1C,
  https://claude.ai/artifact/R3QT3CH9TdTzjQCgzYreqi; it replaced "Pay in installments with
  valU"). "No payment until we review your order" was removed, since checkout follows Ariika
  (Adel, 15 Dec 2026, option C, https://claude.ai/artifact/3i3JezESRDGBBZCc5EYeBU).
- Footer Help column: Delivery, Payment, Cancellation policy, Made-to-measure orders, Care.
  "Payment & deposits" became "Payment" (option B), and the cancellation policy has its own link
  and page (Adel, 15 Dec 2026). Both pages come with feature 006; until then the links lead to
  "coming soon".
- An installment line under product prices ("or EGP 4,000/month with valU") may be added later.
- Paymob methods to switch on (question 17; Adel, 15 Dec 2026, option A,
  https://claude.ai/artifact/HMGf1CngA4AHHaawaWB3bk): cards (Visa, Mastercard, Meeza), Apple Pay,
  mobile wallets, and installments with valU, souhoola and seven, so the footer matches the
  account. Not for now: Sympl, Forsa, Halan, bank installments, Aman/kiosk.

## Page addresses

- Plain words, one level (question 13, review R10; Adel, 15 Dec 2026, option C,
  https://claude.ai/artifact/3vVWofhrtFhFnpvbHa4pXT): categories `/en/shop/<handle>`, products
  `/en/products/<handle>`, collections `/en/collections/<handle>` (and the same under `/ar/`).
  A product's address never changes when it moves category; "shop" keeps admin-made category
  names apart from the site's own pages (`/en/sale`, `/en/account`). Handles stay in English
  letters in both languages. Feature 002 renames today's `/c/<handle>` (`src/lib/routes.ts`;
  those links lead to "coming soon" until then).

## Feature 003 as built (Dec 2026)

Decided while building the bag, checkout and accounts (PRs #29–#36); the looks and texts are in
`docs/homepage-design.md` and `docs/content-model.md`.

- The bag: 1 to 99 of a piece; typing 0 removes it. Each "+" and "−" is checked by the shop, as
  is usual for shops, and the page shows it is waiting (Adel, 20 Dec 2026). A piece taken off the
  shop or sold out stays in the bag with its price but is left out of the totals until removed.
- An order's private link is made from the order id under the server's secret
  (`COOKIE_SECRET`): changing that secret breaks every order link already sent.
- "Mark delivered" is hidden while a cancellation request waits: the request is answered first.
- Codes: the bag keeps the shopper's one code itself (Adel, 23 Dec 2026, option A), so an offer's
  code waits on the bag until its conditions hold, and a code the shop takes off is explained. An
  order lists its pieces in the order they were added to the bag (Adel, 23 Dec 2026, option A).
  Trying codes is limited to 10 tries a bag and 50 an internet address in 10 minutes.
- Accounts: a sign-in link lasts 30 minutes and works once. The link's page signs in from the
  browser, so mail scanners can't use it up. Signing out forgets the bag on that device; a
  device's bag joining the account's bag drops the device bag's code.
- Emails: one the mail service could not send is sent again every 10 minutes for 24 hours. On a
  computer and in CI every email goes to Mailpit, a test mailbox that sends nothing out; staging
  and the live shop send through Resend once Adel's account is set up (see Still open).

## Still open

- Delivery: the fee amounts per governorate (typed in the back office).
- Payments taken before delivery (at the showroom, part payments) and how the team records them:
  decided with feature 004's payments (Adel, 20 Dec 2026: "Don't focus on this until we complete
  the payment in feature 4"). Built in feature 004, phases 2 and 3. Medusa's full refund by itself on
  cancelling a paid order (PR #32 code review, finding 2, 23 Dec 2026) is closed in phase 4:
  cancelling a paid order asks what is kept, and only the refunds the team makes are recorded.
- Stock below zero (PR #32 code review, finding 7): decided by Adel, 25 Dec 2026. Made-to-order
  pieces are left as they are: delivering one with no stock typed takes its number below zero on
  Medusa's Inventory page, which is harmless (a line in the team's guide explains it). Pieces sold
  from stock (textiles, tableware, decor) must not oversell: the product's page in the admin gets
  one choice, "Made to order" or "Sold from stock"; "Sold from stock" unticks "Allow backorder" for
  all its sizes and colours, including ones added later. Set on each product, never by category.
  Look and data model approved from samples (25 Dec 2026, question 9 A,
  https://claude.ai/artifact/WHP5Ye4gQdvNdEEfxzdYgN): "How it is sold" on the product's "Casamia
  details" panel, kept as one new field on the product's Casamia details; products already in the
  shop start as "Made to order". Built in its own small PR after phase 3 of feature 004; the small
  things chosen while building are in "Decided while Adel was away".
- Emails on staging and the live shop: Adel's Resend account and its SMTP key in the server's
  `deploy/.env` (`deploy/README.md`), set up later, with the domain (Adel, 24 Dec 2026, option
  B). Until then staging writes its emails to the backend's log. Before the domain is verified in
  Resend, emails come from `onboarding@resend.dev` and reach only the Resend account's own
  address.
- Domain name (before production) and the showroom's address (the placeholder "Your showroom
  address" stays for now: Adel, 13 Dec 2026). The showroom opens every day, 11 am to 9 pm, and
  the WhatsApp number is in (Adel, 13 Dec 2026; he will change it later).
- Adel's outside accounts (question 17, 15 Dec 2026): a Paymob merchant account with test keys
  now and the methods above switched on (live keys before launch); a verified Meta business
  account and the shop's WhatsApp number on Meta's WhatsApp Business Platform. No SMS provider.
- Paymob (feature 004, phase 1, 25 Dec 2026): paying online is built and tested against a
  stand-in for Paymob (`tools/paymob-stand-in`); no real Paymob key has been used yet. Left:
  - Adel's test keys, typed by him on the staging server: then the checks with a test card and a
    test wallet, the points marked "check in test mode" in
    `specs/004-paymob-payments/contracts/paymob.md`, and a real Paymob notice kept for the
    signature test (task T039, moved to T117 until the keys exist);
  - the live keys and Paymob's own approval of the shop, before launch (feature 006);
  - emails for a payment that arrives with nothing to place it on (its bag changed after the
    payment was let go of): it is refunded in full at once and logged for the team; whether the
    shopper and the team also get an email, and its words, are Adel's to decide.
- Logo (later, with Claude). Real product photoshoot replaces all mockup photos before launch.
- Back office fields: Medusa's product form shows many fields Casamia doesn't use (Adel, after
  adding a sofa in under 5 minutes, 16 Dec 2026). Medusa can hide whole cards on a page
  ("Customize page": Attributes, Shipping configuration, Sales channels) but not single fields
  in its forms. Options shown: hide those cards, a "Product guide" page in the back office, or
  changing Medusa's own forms (https://claude.ai/artifact/GVsC23Mbqo1grNW38HUGSx). Adel decides
  at stabilization.

## Decided while Adel was away (from 25 Dec 2026)

Adel, 25 Dec 2026: while he is away, each phase is reviewed by an agent with a fresh eye, fixed and
merged once every check is green, and the choices he would have picked from samples are made from
best practice and written here (and in the PR) for him to review later. Any of them can be changed.

Phase 3 of feature 004, asking for a payment (his picks from the samples stand; these are the small
things found while building):

- After any payment, a waiting request for more than what is still to pay ends, so nobody is asked
  to pay more than the order costs. A request for less stays open.
- A request that ended unpaid leaves one quiet line on the panel ("The link to pay EGP 25,547, asked
  for on 25 Dec 2026, has ended unpaid"), so the team knows to ask again.
- A request recorded as paid at the showroom is kept as a payment of its own, and the request's own
  Paymob collection is closed. A customer already on Paymob's page can still finish: that money is
  recorded too, and shows as owed back if it is too much.
- The pay page's WhatsApp link opens with "Hello, I'm writing about the payment for order 1045."
- If paying online is off, the pay page says so in place of the button.
- Arabic: four phase 1 texts that addressed a woman ("حاولي", "لكِ", "ستجدينها") now read like the
  rest of the site, as men and women both see them.

From the fresh-eye review of phase 3 (25 Dec 2026):

- **For Adel to decide**: whoever holds a pay link can also open the order's page from it ("View your
  order", as in the picked sample), and so sees the address and the pieces. Kept as picked, since the
  link goes only to the customer's own email and WhatsApp. If links may be passed on to someone else
  who pays, the button can go, or show only once signed in.
- **Data model**: a payment the team records on a request keeps that request's id
  (`metadata.recorded.request_id`, beside its way, day and note). The panel then says which request
  it paid, and removing the payment as a mistake ends the request, so the team can ask again.
- The page back from Paymob may ask where a payment stands 240 times an hour for one bag or request
  (was 60): a customer who tries four times in an hour never meets the limit.
- "Payment requested" that the mail service could not send is not sent again once its link has
  stopped working.
- Left for phase 4 (done there): cancelling a cash-on-delivery order with a payment already made
  through a link still let Medusa refund it through Paymob on its own.

"Made to order" or "Sold from stock" (Adel's pick and data model stand; the small things):

- Every new size and colour has its stock counted from the start (Medusa's "Managed inventory", which
  its own form for a new product leaves unticked), whether made to order or sold from stock, as the
  data model of feature 002 says. Each order then reserves its pieces, so a product can be switched
  while orders are open: they can still be delivered, and their pieces are not sold twice (from the
  fresh-eye review, 26 Dec 2026).
- A size or colour not counted until now (unticked by hand, or made before this) with an open order
  can't be switched: Medusa could never deliver that order. The panel names the orders to deliver or
  cancel first.
- A product with custom sizes is always made to order: the panel refuses "Sold from stock" for it,
  and the "Custom size rule" panel refuses a rule for a product sold from stock. Each says what to do.
- Back to "Made to order", every size and colour can be ordered with none in stock again. A one-off
  piece the team unticked by hand on a made-to-order product stays unticked.
- A piece sold from stock keeps the lead time it had, hidden, for the day it goes back.
- A customer already on Paymob's page when a product is switched, and none is typed in stock yet, gets
  their money back by itself and no order: the owner's guide says to type the stock straight away.

Phase 4 of feature 004, refunds and cancelling a paid order. No samples were picked for it, so its
look and texts follow the forms and lists Adel picked for phases 2 and 3, and best practice for
refund emails (short and factual: how much, how, when, how long) and for a shop's refund form (the
amount filled in and open to change, for each way it was paid; said plainly that it can't be undone).
Screenshots for his review: https://claude.ai/artifact/Gy5MhRPgYHVN6XTMREEcVz.

- **"Refund"** sits beside "Request payment" and "Record payment", and slides in the same way. It
  offers only what can go back: each payment made online, and bank transfer while money is owed
  back. Money owed back is filled in; money given back is left for the team to type. Two payments
  made with one card are told apart by Paymob's number.
- **Refunds** list under the payments: where the money goes, who made it and when, and "On its way",
  "Sent", "To send" (with "Record as sent") or "Failed", with Paymob's reason and "Try again".
- **"Cancel order"** is a new button on the panel for every order not delivered yet. With nothing paid
  it only asks to confirm. With money paid, it and "Accept and cancel" ask what Casamia keeps (0
  filled in, up to 30% of the order and what was paid), and say what goes back and how before
  anything moves.
- **The order's page** lists each refund after the payments, then "Refunded" and "Kept by Casamia". A
  refund Paymob did not make shows as "On its way": the team is on it.
- **"Order cancelled"** says what was paid, kept and comes back when money was paid; **"Refund"** is
  sent once for each refund, when the money is on its way. Both say "5 to 14 working days" for
  Paymob. **For Adel to confirm** with Paymob: no figure of theirs was found.
- All of these texts are in the code, as the ones before them (`docs/content-model.md`).
- **Data model**: beside the table Adel approved (D32), a refund keeps which payment it goes back on
  (`payment_id`) and Paymob's own number for it (`paymob_refund_id`), so each of Paymob's messages is
  about the right refund.
- A refund whose answer is lost is never sent twice: it stays "On its way" until Paymob's message or
  the shop's own question settles it, and is given up on after an hour if Paymob has no record of
  it, or does not say (then the panel sends the team to look in Paymob's dashboard before trying
  again). The team is emailed "Money to refund" if the money is owed back.
- **A refund is made only while the money is as the team saw it.** When someone refunded, or the
  customer paid, since the form was opened, "Refund" and "Try again" are refused ("The money on this
  order has moved since you opened this. Check its refunds first") and the panel shows what is new.
  Pressed twice, or by two people, the same money goes back once.
- A failed refund can go back by bank transfer instead, while its money is owed back. The shop can't
  stop Paymob from making the first one after all.
- **"Check a refund"**, a new email to the team: Paymob made a refund the order was not waiting for.
  Either the shop had taken it for failed, or someone made it in Paymob's own dashboard. It is
  written on the order, counts as refunded, and the customer gets the "Refund" email. The team checks
  that the money did not go back twice. Refunding from the panel stays the rule.
- An order cancelled asks the customer for nothing, even when more went back than should have.
- "Record as sent" can't be undone, and a transfer still to be sent can't be taken off the order.
- A payment recorded by hand can't be removed as a mistake once money of it went back.
- Medusa's own way to run any of its workflows by name is closed in the admin, as its refund buttons
  are: it could refund or cancel around the panel. No page uses it.
- Medusa's own order page can show an "outstanding amount" after money is given back; the panel's
  figures are the ones to read.

Phase 5 of feature 004, polish. Nothing the customer sees changes.

- **Paymob's keys are typed with a helper** on the server (`deploy/set-paymob-keys.sh`): it asks for
  the five settings, shows nothing of what is typed, refuses one of the wrong shape and keeps the
  others as they are. `deploy/README.md`, "Paying online", has the steps.
- **For Adel to do with the keys**: set each way's "Webhook URL" (its "transaction processed
  callback") in Paymob's dashboard to the shop's address. The shop names its address with every
  payment, but Paymob's guides do not say whether a refund made in the dashboard itself uses it.
- **For Adel to know**: Paymob's API key is the same in test and live, so the one typed on staging is
  also the live shop's.
- **A payment message that could have been changed on the way is checked with Paymob first.** From the
  fresh-eye review (26 Dec 2026): Paymob's signature does not cover the shop's own reference, nor
  where the payment's number ends, and the customer's browser carries that signature back from
  Paymob. With some skill, a customer could have had one payment counted several times, or their
  money sent back while the order stayed. Such a message now changes nothing by itself: the shop asks
  Paymob, and goes by its answer. It never ran with real keys.
- The check after every deploy also sends a payment notice Paymob did not sign, and expects it to be
  refused. It is safe on staging and the live shop: it changes nothing.

Adel, 26 Dec 2026, for feature 005: the same again while they are away, with independent phases built
side by side where that helps. Staging is not touched.

Phase 1 of feature 005, staff accounts and roles.

- **The Team page** is a list with one row for each person (name, email, role, and "Active", "Invited,
  until 2 Jan 2027", "Invitation ended" or "Switched off"), a ⋯ menu on each row, and "Add a person" in
  a panel from the side, as the rest of the back office. Each role is chosen with a line under it that
  says what it may do.
- **"X: the owner does this"** stands where Sales would have "Refund", "Remove" or "Cancel order" with
  money paid, so they know whom to ask. Everything else a role may not open is left out of its menu;
  its address answers "Access Denied" in Medusa's words.
- **Sales reads products and prices** and changes none. On Medusa's order page they can
  correct the email and the addresses; on the stock page, only how many there are.
- **Medusa's own "Fulfill" button is closed**, for the owner too: an order is delivered once, with
  "Mark delivered". An order sent with that button earlier can still be finished or taken back by the
  owner. Medusa's own returns, exchanges and claims are closed (Casamia's returns come in phase 6), and
  so is its Users page.
- **An invited person can't change the address** they were invited with: it is the one they sign in with.
- **A switched-off person** reads the same words as for a wrong password, so nobody learns which
  addresses have an account. "Reset" does the same.
- **A new password ends every other session** of that person, on every device.
- At most 5 emails for a new password an hour for one address. An invitation whose email could not be
  sent is tried again for a day.
- **The team's emails** ("Money to refund", "New order" and the others), when no address is set in
  Casamia settings, go to the oldest Owner who can sign in, never to someone switched off.
- **A new page or address of Medusa's is refused to Sales and Workshop until it is put on the list**,
  and a test reads every address of the running shop and fails when one is missing from it. An update
  of Medusa can't open anything by itself.
- The two emails and all these texts are in the code, in English (`docs/content-model.md`).

From the fresh-eye review of phase 1 (26 Dec 2026):

- **For Adel to decide**: five wrong passwords pause an address for 15 minutes (FR-020), so someone who
  knows the owner's email can keep them out by typing wrong ones again and again. A new password by
  email always opens it. Kept as the spec says; the pause could count by address and by the network the
  tries come from together, which keeps a stranger from shutting the owner out but lets one with many
  networks try more often.
- **Only someone invited can choose a password** for the back office. Medusa took one from anybody for
  any address, so a stranger could have taken an address first, or learned who has an account.
- **The team signs in at one address only.** Medusa answered the same sign-in at others, without the
  pause; they are closed.
- **The servers no longer log every request.** Medusa wrote each one's whole address, and an
  invitation's or a new password's link would have been in it. Errors and events are logged as before.
- **A person switched off before they made their account** is invited again when switched on; one whose
  account exists gets it back.

Phase 5 of feature 005, homepage content.

- **The Homepage content page** is a list of the twelve parts in the order a visitor meets them, in
  three groups: "Top of every page", "Homepage" and "Footer of every page". Each row says who saved it
  last. **Edit** opens the part in a full window, as a look does, with English and Arabic side by side.
- **Each part is saved by itself.** When someone else saved it meanwhile, nothing is lost: the window
  says who and when, and asks "Open the new version" or "Save mine over it". Leaving with something
  typed asks first.
- **A text is needed in both languages.** What is missing is named beside its field, in words ("Slide
  2: the Arabic line is missing"), and nothing is saved until it is there. The sale line, the
  showroom's address and its opening hours can be left empty in both languages: the site then leaves
  them out.
- **Photos** are JPEG, PNG or WebP, up to 10 MB, and checked as soon as they are chosen. The smallest
  sizes: opening photos, the sale and made to measure 1600 × 1000, the designer 1000 × 1250, the
  showroom 1600 × 900. A replaced photo stays in the shop's storage.
- **What must stay in view** is a dot on the photo, dragged or moved with the arrow keys, with a picture
  beside it of how the photo is cut on a computer and on a phone. A new photo starts from its middle.
- **The sale has a switch**, "Show a sale on the homepage". The line above the menu is its own text, in
  "Top bar", and both pages say so. Once a sale is taken off and saved, the next one starts empty.
- **A new or changed link is opened on the site before it is saved**, and refused when it does not open.
  A link nobody touched is never asked about, so an old one can't stand in the way. An address copied
  from the browser works as it is, and leads each visitor to the page in their own language. An address
  elsewhere has to start with https:// and is not opened.
- **The payment logos** are switched on or off, and always show in the same order.
- **The homepage's reviews** are not here: they stay on the Reviews page.
- **If the shop is restarted while the back office is down**, the homepage shows the words and photos it
  started with, without a sale, until the back office answers. Otherwise it keeps what it last showed.
- Every text of this page is in the code, in English (`docs/content-model.md`).

From the fresh-eye review of phase 5 (26 Dec 2026):

- **For Adel to decide**: the line above the menu shows without a sale too, as decided for feature 001.
  So after a sale that ended is switched off, its old line comes back until it is emptied in "Top bar".
  Kept, and the Sale window now says so; the line could instead show only while a sale does.
- **A replaced photo starts from its middle** in every part. In three of them it kept the point of focus
  of the photo before it.
- **While a part is being saved nothing more can be typed in it**, and while a photo is on its way its
  place stays: typing was lost, or the page stopped working. Closing or reloading the page with
  something typed asks first. The browser's Back button inside the back office does not ask yet, as
  with looks.
- **The dot on a photo** is dragged by itself, or put where the photo is clicked, so a finger that
  scrolls past the photo no longer moves it.
- **A page typed with a last slash or its language** (`/en/sale/`) is saved as the site writes it
  (`/sale`). It led to "Coming soon" before. A link to a page made in the last 5 minutes is still
  refused, and the form says so.

Phase 2 of feature 005, stages.

- **On the order's panel, the stage comes first**: its name in a colour, the due day, one dark button for
  the next stage and a timeline with the latest move on top. "Mark delivered" is the dark button only
  once the order is Ready; before that it is still there, quieter.
- **Each move is two presses**: the button, then one question that says what the customer will see. The
  way back is a small "Move back" list with the nearest stage first.
- **Where our parts stand**: Medusa puts everything added to its pages at the bottom, so "Casamia order"
  was under "Metadata" and "JSON", far from where Adel picked it (22 Dec 2026). It is now right under
  the order's summary, and "Orders by stage" above the list, for everybody. The owner can arrange a
  page differently with the button at its top right; that arrangement then stays.
- **Orders by stage** is a row of buttons with counts above Medusa's list ("Placed · 4", "Late · 1").
  Pressing one lists those orders there. Medusa's own list can't be filtered by our stages.
- **The Workshop page** is a list by due day, each order with its photos, sizes and fabrics. An order
  opens on a page of its own with large photos, where it is moved. Pieces that come from stock are
  shown too, marked "From stock, nothing to make", so an order is packed whole. The Workshop role
  lands on this list after signing in.
- **The customer's steps** go down the page on a phone and stay along the thin line on a computer.
- **"Your pieces arrive together"**: checkout says in about how many weeks, once the last one is made.
  The order's page and the emails say the same without the weeks, which would soon be wrong.
- **A piece made to order without a lead time** now says "Made to order" in the bag, at checkout and on
  the order's page. It said "Ready to ship" before, which was wrong.
- **The emails** "We are making your order 1042" and "Your order 1042 is ready" show the pieces with
  their photos, as "Order placed" does. One of each per order. When an order is moved back nobody is
  emailed. If the mail server was down and the order was delivered or cancelled meanwhile, the late email
  is not sent.
- **Orders placed before this feature** show as Placed. They join the workshop's list once Sales or the
  owner starts their production or sets their delivery day, as nobody wrote down what was made to order then.
- **An unpaid payment** stops only the start of production. Sales and the owner may start anyway; the
  Workshop reads "Sales or the owner starts this one", without the amount.
- Every text of this phase is in the code (`docs/content-model.md`).

From the fresh-eye review of phase 2 (26 Dec 2026):

- **The timeline says "the customer was emailed" only when the email really went.** Before, it said so of
  every move that has one, also while the mail server was down.
- **An email that waited is sent only if it is still so**: no "We are making your order" once the order is
  ready, or after it was moved back by mistake.
- **A piece added with Medusa's "Edit order"** reaches the workshop: the order gets its stages, and a due
  day counted from the day the piece was added. It stayed out of the list before.
- **When the lead time of a piece isn't known**, checkout, the order's page and "Order placed" say no
  number of weeks at all, as nobody knows how long that piece takes. The team's due day still counts the
  longest lead time that is known.
- **An order from before the feature** keeps what its pieces are from its first move on. A change of the
  stock could change it before.
- **Cancelling a paid order before production started** says that everything goes back and why, without
  an amount to fill in.
- **Once the order is ready**, its page says "Your pieces arrive together.", without "once the last one is
  made".
- **The workshop's tablet** opens the list after each sign-in, and the page of one order reads it again when
  the window is looked at. After a move the keyboard stays at the stage, which is read out.
- **One failed write could have closed the workshop's list** for everybody. It can't any more.

Phase 4 of feature 005, consultations.

- **The Consultations page** opens on a list: those waiting for a call first, the longest wait at the
  top, then the confirmed. Two more tabs show a week and a month with the places left at each time.
  Pressing one opens it in a panel from the side, as the rest of the back office; "Add by hand" is the
  same panel. On a phone the week's days stand under each other. It is the first of Casamia's pages in
  the menu, as it is each day's work.
- **Weeks start on Saturday**, and times read "3 pm".
- **"Was it held?"** stands on a confirmed one whose day has passed, until it is marked as done or
  cancelled. Done and cancelled ones are left out of the list until asked for (the last 30 days), and
  cancelled ones out of the calendar.
- **At most 20 at the same time** can be set; empty means one. Only confirmed ones count, whatever their
  places: a showroom visit and a video call share the number.
- **The number holds for the team too**: nothing can be confirmed or added into a full time, not even as
  waiting. The owner raises the number first.
- **The team can book any day from today**, not only the 14 days the site offers.
- **A confirmed one that is changed** stays confirmed, and the visitor is emailed "Your consultation has
  changed" only when the place, day, time or address is another. A changed plan or note sends nothing.
- **Nothing is emailed about a day that has passed**, nor when one is marked as done, nor for one added
  by hand as waiting.
- **Confirming offers WhatsApp's ready message** at once, in the visitor's language, with the address or
  the video call's link in it. The team can change the words before sending.
- **The drawer's look stays as approved.** A full time, or a day with none left, is crossed out and can't
  be picked. The second day at 3 pm is still picked to start with; when that is full, the next open one.
- **A time taken while the visitor was typing**: "This time has just been taken. Please choose another;
  everything else you typed is still here." The times are the new ones, and nothing typed is lost.
- **A request that didn't go through** never shows the thank-you. It offers to try again, or WhatsApp with
  the request already written.
- **The thank-you comes only once the request is kept**, so it can take a moment longer than before; the
  button reads "Sending…".
- **At most 10 requests an hour from one internet address**, as for the shop's other forms. The message
  offers WhatsApp instead.
- **The team's email goes to the address for orders** in Casamia settings, as for orders and payments.
- **Each change says who made it**: a consultation's steps, and now Casamia's settings too, are kept with
  the person and the time, for the reports to come.
- The five emails and all these texts are in the code (`docs/content-model.md`).

From the fresh-eye review of phase 4 (26 Dec 2026):

- **For Adel to decide**: three small additions to the approved data model of consultations (D40), made
  while building: the address or link holds up to 500 characters and the team's note up to 1,000, and the
  database keeps the consultations sorted by day and by where they stand, so the calendar stays quick.
- **Two people with the same consultation open** can no longer undo each other's work. The second to save
  sees it as it is now, with what they typed still in its place, and saves again. Before, an old panel
  could put back an old time, take away an address a colleague had typed, and email the visitor about it.
- **"WhatsApp" in the visitor's consultation emails opens a chat** with the shop's number, the one in
  Homepage content, and "book again on our site" opens the shop in their language. The orders' emails still
  have the plain word; they can get the same.
- **Times are said to be Egypt's**: a small "Egypt time" under the times in the drawer, and beside the time
  in the visitor's emails and the WhatsApp message.
- **A note can be written after the day has passed**, such as "Came with two samples". It was refused.
- **The Consultations page keeps itself up to date**, each minute while it is looked at. It showed what
  there was when it was opened, and still called yesterday "today" the morning after.
- **A late email is left out** when the consultation's day has passed, or when a newer change has an email
  of its own.
- **In a video call's link, only the link opens**: a code typed after it stays beside it as a text.
- **Two settings saved at the same moment** are both kept, and Save in Casamia settings sends only what was
  changed there.
- **An email such as `mona@gmail`** is refused when one is added by hand, as a wrong mobile is.
- **The booking drawer can't be closed while the request is on its way** (a few seconds; 15 at most), so a
  visitor always hears whether it was kept. And "Request appointment" pressed before the times have
  loaded now says that they are loading.
- **A link to a consultation that is no longer waiting or confirmed** opens the page and says "This
  consultation isn't in the list any more".
- **The limit of 10 requests an hour from one address is not exact** when many come at the very same
  moment: a few more can get through. It is the shop's own way of counting, for its other forms too, and is
  left as it is.

Phase 3 of feature 005, deliveries.

- **The delivery day is its own part of the order's panel**, under the stage, with one form that slides in
  from the side as the others do. "Casamia's team" is picked to start with.
- **Hours are free to type**, both or neither. The form says so when they end before they start.
- **A day can be agreed before the order is ready**, and the Deliveries page then says the order's stage.
- **Removing a day emails nobody.** The question says so, and to call the customer if they expect you.
- **The menu has a fixed order.** Medusa listed our pages in the order the disk gave their files, which
  differs from one computer to the next. Now each day's work comes first (Consultations, Deliveries,
  Returns, Reviews, Workshop), then the Owner's pages, each group by name.
- **After the day has passed** the note can still be changed ("nobody was home"); new hours need a new day.
- **The Deliveries page**: what is ready with no day first, then what was missed, in red, then the days in
  order. Each delivery is one row with where, what and the cash; the day is set on the order itself.
- **"Print" is one press** beside each day: black on white, without photos, each order kept whole on one
  page. The driver's note and the cash to collect are on it; the prices of the pieces are not.
- **On the customer's page** the last step becomes "Delivery, Wed 6 Jan, 10 am to 2 pm". The courier and
  "Follow your parcel" stand under the steps.
- **The email "Your order 1045 comes on Wednesday 6 January"** has the day large, the address and what is to
  pay in cash. When it changes, the email says "Your delivery day has changed". A day changed twice in a
  moment sends only the last.
- **The timeline** on the order shows each day set or removed, and by whom. A change of the note or of who
  delivers is kept too, for the record, but doesn't fill the timeline.
- Every text of this phase is in the code (`docs/content-model.md`).

From the fresh-eye review of phase 3 (26 Dec 2026), the choices in it:

- **An old form never undoes what someone else saved.** Two people with one order open: the second is told
  "Someone else changed the delivery while you had it open", and the form shows the delivery as it is now.
- **A day that has passed is no day to the customer.** Their page and "Your order is ready" then say that the
  team will call to agree on a day; no late email names it. The team still sees it, in red.
- **The customer is told each day once**: not again when a day was moved and moved back before the email
  went, and "has changed" only when they were told another day before.
- **While the customer asks to cancel**, a new day or new hours wait for the answer. The Deliveries page and
  the paper say "The customer asked to cancel: answer that first".
- **"Print" reads the day again first**, so the paper has what is still to pay now. It also says when an order
  is not ready yet.
- **A day at most a year ahead**, so that a mistyped year is noticed.
- **An older bug, from feature 003, found on the way:** once an order with a coupon code was delivered, its
  page and the panel counted the code again, up to three times. A paid order of 62,700 with a 10% code then
  showed 13,600 "owed back". The code now counts once, also on orders delivered before.

Phase 6 of feature 005, returns.

- **"Ask to return" is a page of its own**, opened from the order's page: tick the pieces, how many and why,
  then how they come back, with what the customer gets back beside it on a computer and under it on a
  phone. It is worked out again with every change, and nothing can be sent before it is seen. If a fee
  changed meanwhile, the page shows the new amount and asks to send again.
- **Three reasons**: "I changed my mind", "It is faulty or damaged", "It is not what I ordered". One reason
  for each piece. A piece made to order shows only the last two, and says why. The customer can write more,
  but doesn't have to.
- **The trip back** costs the governorate's delivery fee of that day. It is free when something is wrong
  with a piece in the request, or when the customer brings the pieces to the showroom. When the trip costs
  as much as the pieces, the page says that nothing would come back and to bring them instead.
- **Product pages have a "Returns" row** under Delivery, and checkout says it under each piece. The bag
  doesn't: it would be a third time.
- **The order's page** says until which day pieces can be returned, and lists each return with where it
  stands: "Waiting for our answer", "Accepted", "The pieces are with us", "Done" or "Not accepted" with the
  team's reason. "Message us on WhatsApp" stays for anything else.
- **On the order's panel** each return has only the one or two buttons of where it stands. Declining needs a
  reason, which the customer reads as written; the form says in which language to write it.
- **After a no**, the customer can ask again for the same pieces while their days last.
- **"The pieces are back"** asks for each piece whether it is good or damaged, and whether to sell it again.
  "Sell again" is on for a good piece from stock and goes straight into the stock. A piece made for a
  customer is never put back.
- **An accepted return can still be declined** until its pieces are back, with a reason, as when they never
  come. Otherwise it would stay open for good.
- **The refund starts from what the customer was told**, and the Owner may change it, down to nothing and up
  to what the order costs. The form says first what goes back and how.
- **The first delivery's fee goes back once**, with the return that really makes the order whole. If a
  customer was told it, and the rest of the order is not back, the form leaves it out and says so.
- **Each return keeps two more amounts** (data model, for Adel's review): the delivery fee in it
  (`delivery`), and what was paid for each of its pieces (`paid`). They keep the fee from going back twice.
- **A return is closed once its money is sent.** Until then it says "Refund not sent yet", with the day it
  is due, and the customer reads that the money is on its way.
- **The Returns page** has the open ones in four lists by what is to be done next: "Waiting for your
  answer", "Pieces are back" with the day each refund is due, in red once it has passed, "Refund not sent
  yet", and "On their way back". Those closed and those declined are a tab away.
- **"Start a return"** is for a customer who called. It is accepted at once, and works after the 14 or 30 days
  too, as the team may be kinder than the rule. A piece made to order still needs something wrong with it.
- **Emails**: to the customer when a return is accepted or declined, and the refund's own; to the team when
  one is asked for, and when its pieces are back and a refund is due. The customer is not emailed that the
  pieces arrived: their page says so, and the refund's email follows within days.
- Every text of this phase is in the code (`docs/content-model.md`).

Phase 7 of feature 005, reports. Adel was away: these are picks for their review.

- **One page, "Reports", in the owner's menu.** Four figures on top (orders placed, orders cancelled, net
  collected, still to pay now), then three plain tables: the money by way of paying, the ten best
  sellers, and the orders still to pay. No charts: the amounts are what the accountant needs, and
  they read well on a phone.
- **The days**: the page opens on "This month", which is the 1st up to today. "Last month" is one press
  away, and any two days can be typed. Days typed the wrong way round are put right instead of refused.
- **A cancelled order still counts as placed** on the day it was placed, and as cancelled on the day it was
  cancelled (as in the approved money rules).
- **All five ways of paying are always listed**, also at EGP 0, so a missing one is never a question.
  Online is one line: cards, wallets and instalments together.
- **Best sellers go by the number of pieces**, then by amount. All sizes and fabrics of a piece count
  together. The amount is what was paid for the pieces after codes, without delivery. The name and
  photo are those the piece has today.
- **"Still to pay" is about cash on delivery only**, as it stands now, the oldest order first. The first
  20 show, then "Show all". Each number opens the order.
- **The file is one table** with fixed columns (part, name, order, how many, amount), its days in its name
  and the day it was made inside. Amounts are plain numbers, so a spreadsheet can add them.
- **How the figures are worked out**: one read of the database finds the orders, then the same money code as
  each order's own page adds them up. So the report and an order never disagree. A month of 1,000 orders
  takes about a second.
- Every text of the page and the file is in the code, in English (`docs/content-model.md`).

- **The browser tests on GitHub run in two parts side by side**, each with a shop of its own: one after
  the other they reached their limit of 30 minutes. It is what Adel chose for the backend's tests (23 Dec
  2026). The check that must pass is still `e2e`, and waits for both.

From the fresh-eye review of phase 7:

- **An order whose amounts can't be worked out never takes the report with it.** Medusa's own "Edit order"
  and draft orders accept what the shop never sells (more than 99 of one piece, half a pound, a code
  worth more than its pieces). Such an order is in none of the figures, and the page and the file name
  it with its number. Phase 8 makes those pages refuse such amounts, and
  makes orders made by hand work: today their own page and emails fail, as they keep no language (T132).
- **An order made by hand stays "cash on delivery"** when its first payment was one the team asked for and
  the customer paid online, so it is listed as still to pay until it is paid in full.
- **A bank transfer counts on the day "Record as sent" was pressed**, and an order made from a draft on the
  day the draft was made. The guide says both.
- When the figures can't be read again, the page keeps the old ones and says so.

Phase 8 of feature 005, polish. Adel was away: these are picks for their review.

- **Medusa's draft orders are closed**, for the owner too, and out of the menu. An order for a customer who
  called is placed on the site with their details: a draft knows nothing of the delivery fees, custom sizes,
  the stock and the languages, so its page and emails failed. If the team needs an order form of its own in
  the back office, that is a feature to plan.
- **"Edit order" refuses what the shop can't work out**: more than 99 of a piece, half a pound, a code that
  takes more off a piece than it costs. It says what to change; nothing is saved until then. A code is not
  worked out again by an edit: what it took off each piece stays.
- **"Edit order" is refused once the order is delivered.** A piece added then was never made, sent or offered
  for a return. A new order is placed for it.
- **A payment asked for ends when an edit leaves less to pay than it asks for**, as after a payment. The
  customer could still pay more than the order cost.
- **An address or email corrected on Medusa's order page is checked as at checkout.** The governorate is typed
  by its name in either language. Before, a governorate typed by hand broke the order's own page.
- **The form's box "Apartment, suite, etc." changes the order's apartment.** It was kept where nobody saw it,
  so the driver had the old one.
- **The building can't be changed there**, as Medusa's form has no box for it: write it with the street.
  Adel kept it so (1 Jan 2027).
- **An order that keeps no language is in English**, on its page, its panel and in its emails.
- **"WhatsApp" in every email to a customer opens a chat** with the shop's number, as the homepage's content
  has it. Without a number it is a plain word.
- **Events are tried again.** When an email or a change could not be made because the database was away for a
  moment, it is tried 5 times in about 15 seconds. No email is sent twice.
- **The speed check of an uploaded first slide uses the photo the homepage started with**, so it compares like
  with like: under 2.5 s on a slow phone, as before. A photo full of small details is about four times as
  big a file and showed after 5.3 to 5.8 s there, wherever it was kept. The guide says to keep the first
  photo calm.
- **Notes and addresses refuse characters nobody sees**, which the database can't keep; the site takes them out
  by itself, so nothing pasted is lost and nobody is stopped at checkout.
- **The limits per hour are close, not exact**: two requests at the very same moment can count as one. They are
  there against misuse, so one more or less changes nothing.

## Adel's answers on the back office (1 Jan 2027)

The five open points of the review page (https://claude.ai/artifact/SWF9gS67T2eNPBWvkDkr8L), each
answered with the recommended option: they stay as built.

- **The line above the menu** shows without a sale too. When a sale is switched off its old line comes back
  until "Top bar" is emptied, and the Sale window says so.
- **Five wrong passwords** pause signing in for 15 minutes, by the email address. A new password by email
  always lets the person in.
- **Orders by phone**: Medusa's draft orders stay closed. The team places the order on the site with the
  customer's details.
- **Correcting an address** stays in Medusa's form, checked as at checkout. A changed building is written with
  the street.
- **The data model's additions are confirmed**: what was paid for each returned piece and the first delivery's
  fee; a consultation's address or link (500 characters), its team note (1,000) and the calendar's index.

Also on 1 Jan 2027: the time limits of the tests on GitHub went up, to 40 minutes for a part of the backend's
tests (was 25) and 50 for a part of the browser tests (was 30). On slow machines they ran out of time without
a failing test.

## Feature 006, launch prep: decided while Adel was away (from 1 Jan 2027)

Adel authorised the whole feature ("go ahead with 006") and is away: in each choice the recommended option was
taken after looking at best practice. Every one is for their review and can be changed.

Its scope (`specs/006-launch-prep/spec.md`, Clarifications):

- **The owner changes the policy and help pages** in the back office, in both languages, as for the homepage.
- **The warranty** is 2 years against making faults for furniture and mattresses, the least the law allows for
  lasting goods. Anything else can come back within 30 days when something is wrong with it.
- **Cookies**: "Accept" and "Decline", equally easy to see, and "Choose" with one switch for measuring and one
  for advertising.
- **A person's data**: they write to the shop; the owner runs one command that gives a copy or erases.
- **The trial's orders and example pieces** go with one command before the opening, after a typed yes.

Its data (`specs/006-launch-prep/data-model.md`):

- **D44, the pages and the seller's details** are ten more parts of the content the shop already keeps
  (`site_content`); no new table.
- **D45, the wording an order was placed under is kept** in one small table, `site_content_version` (its phase 2).
- **D46, an order remembers** which wording of each page that was (phase 2).
- **D47, the cookie choice** is a cookie on the visitor's own device for 6 months; the shop keeps nothing (phase 3).

Phase 1, the pages:

- **Nine pages**: Delivery, Returns, Warranty, Payment, Cancellation policy, Made-to-measure orders and Care in
  the footer's Help; Privacy and Terms beside the copyright line. Returns and Warranty are new in Help.
  Studies of online shops advise a returns link of its own in the footer, not one hidden in "Help".
- **The look**: the title, the day it last changed, then short parts with headings in one column of an easy
  width; nothing folded away. The other pages are listed beside it on computers and under it on phones. Each
  ends with "Questions?" and WhatsApp, and the phone and email once entered.
- **The words are drafts** in both languages, from the shop's own rules above. A test compares their days and
  percentages with the ones the code works by. The sentences that rest on the law, or promise something not
  decided before, are in `specs/006-launch-prep/checklists/lawyer.md`.
- **Delivery lists the 27 governorates** with the fee checkout charges, or "Ask on WhatsApp".
- **"Pages" in the back office**, for the owner only, lists the nine pages and **Seller's details**: legal name,
  address, phone, email, commercial register and tax card numbers. Terms and Privacy show those entered.
- **Plain text, never code**: an empty line starts a paragraph, "- " or "•" makes a list, `[words](/help/returns)`
  makes a link. A link that opens nothing, or would show its brackets, is refused.
- **A policy is never shown in old words.** If the site restarts while the backend is down, these pages say "try
  again" until it answers. The homepage still shows the words it started with, as before.
- **The product page and the order's page** link to the returns policy where they state its rules.
- **Two tests of earlier features were corrected**, as they failed by chance on `main` after #53. The speed
  tests' phone had a computer's 1920 px screen, so it fetched each photo twice, the second four times too large;
  it now has a phone's screen, with the same 2.5 s limit. And a press in a back office form waits until the form
  has slid into place.

Phase 2, an order states its terms:

- **Above "Place order"**: "By placing your order you agree to the terms and the returns policy." No box to
  tick; the lawyer's list asks if one is needed (C5). The two links open in a new tab, so nothing typed is lost.
- **"Good to know" at the end of "Order placed"**, as the law asks for a written notice at once: how long the
  order can be changed, what can come back and until when by what was ordered, the warranty, links to the four pages
  and the seller's details.
- **The warranty line is on every order**, also one with textiles only: nothing in a piece says for certain
  that it is furniture, and the line names furniture and mattresses itself.
- **D45 changed from the plan.** The words are kept when an order is placed under them, not with each save of a
  page. The words the site starts with are covered too, and wordings nobody ordered under are not kept.
- **Six pages are kept with an order**: the terms, and those they say are part of them: Returns, Warranty,
  Cancellation policy, Delivery and Made-to-measure orders. So the 2 years and the 30% of that day can be shown
  too. The Terms page now names the cancellation policy among them.
- **"Agreed to" on the "Casamia order" panel**, for the owner and Sales: "Terms of 3 Jan 2027", "Returns policy of
  3 Jan 2027" and the others. Pressing one opens the words of that day, in the customer's language. An order from
  before this has no such line.
- **For up to 5 minutes after the owner saves a page, the site may still show the old words**, as it does for the
  whole site. An order placed in those minutes is noted under the new ones. It is best to change the terms at a quiet hour.
- **The email also says what a change of mind costs** (collecting the pieces, and the first delivery's fee), and
  that a change once a piece is being made may cost something, as the pages do.

Phase 3, measuring only with permission:

- **The notice** is a quiet strip at the foot of the screen, in the page's own colours, and the page can be used behind
  it. "Accept" and "Decline" look the same; "Choose" opens one switch for measuring and one for adverts, both off.
  It does not show on an order's page, a payment's or in the account.
- **"Cookie choices"** is beside Privacy and Terms in the footer, and on the Privacy page. Both, and the notice, are
  there only once an account is set up. An account added later is asked about then.
- **Only the public pages are ever told of**, each written down by name; any other address is not, whatever it is.
- **What was told in the last 5 seconds before a no may still reach Google**, as its script sends a little later what
  it has. Nothing after the no is told, and never a private page.
- **Meta's script is not used.** Tried out, it sent the private address of an order's page to Meta. Each event is
  one image asked of Meta instead, with only the words we write. It has to be tried with the real account before the
  opening (`deploy/README.md`). Its 440 KB of script is not loaded either. What is lost:
  Meta can't match a visitor by what they type in forms, which the shop would not allow anyway.
- **An order is counted just before its page opens**, which may wait up to 2 seconds for Google, for visitors who
  allowed it only. An order whose customer never comes back from Paymob's page is not counted there; the back
  office's Reports have every order.
- **The accounts' numbers are settings of the server**, like Paymob's, not in the back office: staging and the live
  shop never share one. `deploy/README.md`, "Measuring (Adel)", says how to make both accounts.
- **Each image of the shop is built on a machine of its own on GitHub.** One machine building both ran out of disk
  on `main` after #54.

Phase 4, found and shared:

- **A shared link shows the page's own photo**: the piece, the category, the collection, the first look, or the
  homepage's first photo for a page with none. Plain photos, with no name drawn on them.
- **Search engines are told of a piece what its page shows**: its price, whether it can be ordered, the highest
  delivery fee, how long it takes to make, and 14 days to return it. A piece made to order is given as "returns not
  permitted", as Google has no word for "only when something is wrong".
- **The showroom is given once it has an address** in Homepage content; its hours go in the owner's own words.
- **Reviews are not given to Google**: they have no stars (your decision of 19 Dec 2026), and Google shows no others.
- "Coming soon" is kept out of search engines, as the search page is.

From the fresh-eye review of phase 4 (1 Jan 2027):

- **How a piece comes back, and at what cost, is not told to Google**: it has no words for "we collect it for the
  delivery fee, or bring it to the showroom for nothing". The 14 days and the link to the returns page are.
- **One name for the whole site in Google**: "Casamia", with "كازاميا" beside it. Google shows one name per domain.
- **The Sale page is shared with the sale banner's photo** while the banner shows, as the page opens with it.
- **Question for Adel**: within how many days is a piece that is ready to ship delivered? With that, Google can show
  the delivery fee beside those pieces. Until then the shop promises nothing.

Phase 5, opening the shop (`deploy/README.md`, "Opening the shop", has the steps in order, who does each, and the
way back):

- **`launch-check.sh`** reads the shop and prints a line for each of 19 points: done, stops the opening, advised, or could not
  be checked, and where to put it right. It changes nothing and shows no secret. It ends with what only you can confirm.
- **What stops the opening**: an empty seller's detail, the showroom's starting words, no WhatsApp number, no
  delivery fee at all, no piece or one without photo or price, anything of the trial, no email service or another
  sender, no live Paymob keys, photos or site at a trial address, no backup of the last day. **Only advised**: pages
  still in the draft's words, governorates without a fee, missing Arabic or photo descriptions, starting photos on the
  homepage, no measuring, no team.
- **`clear-trial.sh`** removes every order, customer, bag, booking, sign-up, review and the example pieces with their
  looks, collections and sale, all or nothing, after the typed words `clear the trial` and a backup. The shop is closed for
  about a minute. It refuses once the shop takes real payments or is open to search engines.
- **An example you gave photos of your own is yours** and stays. One you only renamed still goes; the command lists the names
  before asking.
- **Every customer account goes with the trial**, also one you made for yourself; the team's accounts stay.
- **The history** loses its lines about orders, returns and bookings, and keeps the others.
- **Back from a clearing**: the backup brings everything back but the example pieces' photo files. Tried out in a test.
- **`move-photos.sh`** changes the photos' address wherever one is saved, after it has seen a real photo open at the new
  one.
- **After the move to the domain, old links still work**: each page of the old address leads to the same page at the new one,
  and the old backend still takes Paymob's messages. These two names are settings, `OLD_SITE_HOST` and `OLD_BACKEND_HOST`.
- **No table or field is new** in this phase.
- From the fresh-eye review of phase 5 (1 Jan 2027):
  - **A photo you uploaded is never deleted by the clearing**, whatever showed it, as no backup holds the photo files.
    Only the examples' own files go. To keep an example as your own, give it your photos **and remove the example's**.
  - **What goes is named before you type the words**: also the looks, collections and fabrics, and, apart, the pieces you
    had already deleted in the back office. A look whose pieces all go, goes too.
  - **Example photos that stay are named** (the categories have some), as advised. So is the top bar's sale line.
  - **The check also opens the back office's address and one photo on the site.** The photo fails when the site was not
    built again after the photo address changed.
  - **After the live keys, a cash order is only advised**, no longer "stops the opening": nothing can be cleared then,
    and it may be a real customer's.
  - **Someone signed in while the trial is cleared is asked to sign in again**, where their account page said it
    could not be shown.
  - **A browser remembers the old address's redirect for an hour**, not for good, so the way back works.
  - **`www.<domain>`** leads to the shop too, once it is in the DNS.
- **The live shop's server**: the same free Oracle server, which Oracle may stop after 7 quiet days. Only free
  services are used for now (Adel, 2 Jan 2027), so it stays so: when the uptime alert comes, press Start in the console. Pay
  As You Go, which Oracle says ends this and stays free within the same limits (`docs/tech-spec.md`), needs a card that could
  then be charged. To look at again with the domain.

Phase 6, a person's data (`apps/backend/src/admin/README.md`, "Someone asks about their data"):

- **`person.sh copy`** saves one file with everything the shop keeps about an email; **`person.sh erase`** forgets them. Both
  are commands on the server, as decided in the spec; the email is asked for, not written in the command, so that the
  server keeps no list of who asked.
- **What goes**: the account and its sign-in, saved addresses, wishlist, open bag, consultations, newsletter sign-up, the
  list of emails sent to them. **What stays without them**: orders, payments, refunds and returns, as the accounts need
  them, with the pieces, the amounts and the governorate. The reports keep the same figures.
- **An erased order reads "Erased customer"** in the back office. **A review keeps its words** under "A customer" / "عميل".
  The other choice was to delete the review; its words alone don't say who wrote it.
- **Their order's page closes**, and with it asking for a return there. The command says so before.
- **Not while something is open**: an order on its way, a return not settled, money to go back or to be paid, a payment
  being made. The command names the orders.
- **Consultations booked without an email** are found by the mobile, and shown apart. They are erased only on a "yes" to
  "Are those consultations theirs?", as they may be a relative's. **Orders with the same mobile but another email** are
  named and left alone.
- **An order made in someone else's account with this email** stays that person's, and gets the account's own email. The
  copy says only that such an order is there. The other choice, treating it as theirs, would hand over or erase another
  person's order.
- **Not while a confirmed consultation is to come, or a payment may still arrive**: someone would visit an address nobody
  has any more, or money would come for a bag that is gone. Should it come all the same, it is given back in full.
- **Someone who works or once worked for the shop** can get their copy, and is not erased by this command.
- **No backup is made before erasing**, as it would keep the person. So it can't be undone; the email is typed twice.
- **The last step looks for the email in every table.** In what people wrote (notes, reviews) only the email is taken out
  and reads "[erased]"; the rest of someone else's note isn't ours to delete. Anywhere else, everything is undone and the
  command says where it is.
- **Addresses left on nothing are emptied too, whoever's they were.** Medusa writes each address changed at checkout or on
  an order as a new one and leaves the one before, with its name and mobile, where nobody sees it or can be told by it.
- **No table or field is new** in this phase.

Phase 7, the whole shop, the words and the photos:

- **One list has every kind of public page** (`apps/storefront/e2e/every-page.ts`, 28 of them). A new page that is not on
  it fails a test. Each page on it is checked in both languages for speed on a slow phone, accessibility, and anything cut
  off on a 320 px screen or with the text twice as large.
- **Any browser test fails when a page of the shop throws an error**, even where nothing can be seen. It found one: leaving the
  homepage while its photos slide.
- **The narrowest phones (320 px) count as a width of their own** from now on. So below about 360 px the sale's title, the
  large name in the footer and the payment badges are a little smaller. The six badges stay on one line, as you picked.
- **When the answer to "Place order" is lost on its way**, checkout looks again, and opens the order if it was
  placed. Before, it said it couldn't place it.
- **When a payment turns out to be open already** (its answer was lost, or another tab went to pay), checkout shows the
  address that payment is for, locked, with "Return to payment" and "Pay on delivery instead". A new sentence says how
  to change it: "The details below are the ones you went to pay with. To change them, choose “Pay on delivery instead”
  first." Otherwise somebody who typed a new address would pay for an order that goes to the old one.
- **The large photo that opens the homepage and the shop's pages is saved a sixth lighter** (quality 65 instead of 75). The
  sale page took 2.5 s on a slow phone, its limit, and now takes 2.1 to 2.2. Side by side at twice the size no difference
  could be seen. Every other photo is as before. Not chosen: a smaller photo on phones, which would be soft, as a phone
  shows only the middle of it; and AVIF, which saves little and makes the first visitor wait for the server.
- **On a phone, a look's photo is 828 or 1200 dots wide** instead of the largest there is: the Looks page took 4 s on a slow
  phone and now takes 1.9. It is still sharper there than the homepage's photo.
- **The line at the very top stays inside its bar**: on the narrowest phones its letters stand a little closer, so today's fits
  on one row. A longer one takes two even rows, up to about 90 letters in English.
- **The designer's quote is the only text in italics**, so only the homepage fetches them now.
- **The server keeps the last 100 MB of each service's log**, so that no log fills the disk.
- **The sheet of words** is made by a command, `pnpm words`, from the shop's own files, so it is never out of date: every text
  in one page, English beside Arabic, by page and email. The back office's words and the team's emails are not on it: they stay in
  English.
- **The list of photos** (`docs/photoshoot.md`) asks for about 40 photos for the site and 3 to 5 for each piece. The sizes
  asked are larger than the back office's least, for large screens. The first photo of a piece is on pure white, as you
  decided on 16 Dec 2026.
