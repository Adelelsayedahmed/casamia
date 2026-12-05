# Casamia: confirmed decisions

The single list of what Adel has confirmed (4 and 5 Dec 2026). This file wins over `plan.md` and
`tech-spec.md` where they differ.

## Business

- Casamia sells ONLY its own products, made in its own workshop: furniture, furniture
  accessories, and textiles (pillows, blankets, throws, bed linen), plus decor (mirrors, vases,
  lighting) and storage (shoe cabinets, bookcases).
- Delivers anywhere in Egypt. Arabic and English. Prices in EGP.
- Has a commercial register, a business bank account and a physical showroom.
- About 100 products at launch. Launch date not set.
- Custom-built website (not Shopify), built by Adel (software engineer) with Claude.
- Brand must NOT mention Cairo ("our own workshop"; Egypt only for delivery).

## Stack

- Monorepo: `apps/storefront` (Next.js 16.5, App Router), `apps/backend` (Medusa 2.23.2),
  `packages/*` (shared types, design tokens). TypeScript everywhere.
- PostgreSQL 16, Redis 7. Tailwind CSS 4. Medusa needs Node ≥ 22.22.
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
- Free design consultation booking (showroom, home or video), handled in the admin.

## Delivery

- Zone pricing per governorate (27 governorates). The actual fee rule is NOT decided yet
  (decide later); build so any rule fits.

## Admin / content

- Homepage content (hero slides, sale banner, top-bar line, "Picked for you") edited on a content
  page in the Medusa admin; section order and design stay in code.
- Rooms (categories) and collections are added, edited, reordered and hidden from the admin
  (Adel, 5 Dec 2026). The storefront MUST NOT hard-code them: homepage sections, navigation,
  footer and category pages show whatever the admin defines, in its order, with photo and
  English + Arabic names, and layouts adapt to any count. The 7 seeded categories are only a
  starting set. How the photo, Arabic name and "show on homepage" flag are stored is a data
  model decision for Adel.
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
