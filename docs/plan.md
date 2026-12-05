> Exported from the Claude Doc "Casamia store plan" (https://claude.ai/artifact/Fd5vtUEpx4A6mR89gEgdPM) on 2026-12-05.
> This is the EARLY plan (4 Dec 2026). Where it differs from `tech-spec.md` or `decisions.md`, those win (e.g. hosting is Oracle Cloud + Docker, not Vercel; images on Cloudflare R2, not Cloudinary; custom requests are custom SIZE only; wishlist, reviews and consultation booking are at launch).

# Casamia store plan

2026-12-04 · @Adel Elsapagh

Casamia is an online store for its own furniture, furniture accessories and home textiles such as pillows and blankets. It delivers anywhere in Egypt, in Arabic and English, with prices in EGP. It takes Ariika's room-by-room structure and makes it calmer and more premium. The site will be custom-built: a Next.js storefront on an open-source commerce backend, with Paymob for payments. A realistic launch is about six months away.

Confirmed by Adel on 4 Dec 2026: Casamia sells only its own products, delivers nationwide, and wants a custom website. Still to confirm: the questions at the end.

## Reference: Ariika, made more elegant

Keep Ariika's structure, which works for Egyptian shoppers, and change its density and finish. Ariika's homepage stacks about 12 sections of banners, grids and category shortcuts; Casamia should show fewer, larger things with more space around them. Notes from [ariika.com](https://ariika.com/), checked 4 Dec 2026.

| Area | What Ariika does | What Casamia does differently |
|---|---|---|
| Homepage | 12 stacked sections: promo bar, category icons, room tabs, campaign banners, new arrivals, bundles, collections, outdoor, bedding, decor, ready-made rooms, newsletter | 6 to 7 sections: one full-width room photo, shop by room, one featured collection, new arrivals, "Shop the look", brand story, newsletter |
| Navigation | Long mega menu: New and featured, Furniture, Outdoor, Bedding and bath, Mattresses, Dining and kitchen, Decor and lighting, Gifts, plus Kids and Business stores | Five top items (Living, Bedroom, Dining, Outdoor, Decor) and Collections; mega menu with one photo per room |
| Product cards | Many sale badges (-15%) and struck prices | Quiet cards: photo, name, price, colour dots; sales shown in one campaign, not on every card |
| Photography | Mix of cut-outs and lifestyle | One consistent style: warm natural light, real rooms, the same angle for every product cut-out |
| Shopping by room | "Discover ready-made rooms" with Shop this look | Keep it and make it central: tap a piece in a room photo to see it and add it |
| Search | Keyword and image search | Keyword search with filters first; image search later |
| Extras | Comparison tool, registry, gift cards, Design Crew, showroom finder | Gift cards and showroom finder at launch; free design consultation instead of Design Crew; registry and comparison later |
| Service | Hotline, 10 AM to 7 PM, free delivery in Cairo and Giza | WhatsApp first, white-glove delivery and assembly as the standard |

Casamia uses its own name, logo, colours, photos and text. Ariika is a reference for structure only.

## Market and positioning

Casamia sits just above Ariika: a premium but reachable home brand for couples furnishing a new apartment and families refreshing a room. Because Casamia sells only its own designs, the brand itself is the product, so the site must feel like a showroom rather than a marketplace.

- **Where:** all of Egypt from launch, with delivery fees and lead times set by zone.
- **Who:** households aged about 25 to 45 moving into new compounds and apartments, who buy on their phone and expect installments.
- **Language and currency:** Arabic and English from day one, prices in EGP including VAT.
- **Promise:** Casamia's own designs, delivered and assembled by Casamia's team or trusted partners.
- **Competitors to watch:** Ariika, Homzmart, IKEA Egypt and local showrooms that sell on Instagram.

## Product range and categories

Casamia sells three product families, all its own. Launch with about 80 to 150 products, so each one can be photographed and described well. Categories and prices below are starting guesses to edit.

| Family | Categories at launch | Rough price band (EGP) |
|---|---|---|
| Furniture | Living: sofas, armchairs, coffee and side tables, TV units, sideboards. Bedroom: beds, nightstands, dressers, wardrobes. Dining: tables, chairs, benches, buffets. Outdoor: lounge sets, chairs, tables | 3,000 to 80,000 |
| Furniture accessories | Mirrors, lamps, rugs, vases and trays, wall shelves, ottomans and poufs | 300 to 15,000 |
| Home textiles | Pillows and cushions, blankets and throws, bedspreads, sheets and duvet covers | 250 to 6,000 |

The site still lets shoppers browse by room (Living, Bedroom, Dining, Outdoor), with accessories and textiles shown in each room. Every product needs fabric or colour options, size, materials, care instructions for textiles, a lead time (in stock, or made to order) and a delivery estimate by zone. Small items such as textiles can be bundled with furniture or sold as gifts.

**Made in Casamia's workshop.** Every piece comes in standard fabrics and sizes that can be bought straight away, plus a "Request a custom piece" option for other fabrics, sizes or finishes. Custom requests show an estimated price and lead time and go to an admin for review. Keep a small ready-to-ship stock of best sellers, textiles and accessories, and show each product's lead time clearly.

**Order review and deposits.** An admin reviews each order before it goes to the workshop. If a deposit is needed, the admin either sends the customer a payment link for the deposit amount through Paymob or invites them to pay at the showroom. The workshop starts once the deposit is recorded, and the customer pays the balance on delivery.

## Site map and pages

_(diagram in the original doc)_

The home page leads to five sections. Shop and Inspiration both lead to product pages, and every product page leads to the cart. A matching Arabic version mirrors every page right to left.

## Features for shoppers and admin

This is the feature list from the project chat, with a suggested timing for each: Launch means needed on day one, Phase 2 means within about three months after. Edit any row, add rows, or change the timing.

### Shopper

| # | Feature | When | Notes |
|---|---|---|---|
| 1 | Home page with hero, featured collection and new arrivals | Launch | Fewer, larger sections than Ariika |
| 2 | Browse by room and by category | Launch | Living, Bedroom, Dining, Outdoor, Decor |
| 3 | Search with filters: price, colour, material, size, in stock | Launch |  |
| 4 | Product page: gallery with zoom, dimensions, materials, colour options, delivery estimate | Launch | Add a dimension drawing for every piece |
| 5 | Wishlist and recently viewed | Launch |  |
| 6 | Cart with coupon codes | Launch |  |
| 7 | Guest checkout or checkout with an account | Launch | Phone number as the main login |
| 8 | Payment: card, cash on delivery, installments | Launch | See the payments section |
| 9 | Order tracking and order history | Launch | Status by SMS and WhatsApp |
| 10 | Account: addresses, saved details, return requests | Launch |  |
| 11 | Reviews and ratings with photos | Phase 2 | Needs real orders first |
| 12 | Arabic and English, EGP pricing | Launch | Full right-to-left layout for Arabic |
| 13 | WhatsApp and live chat support | Launch | WhatsApp button at launch, live chat later |
| 14 | Showroom locations and contact page | Launch | Contact page now; showrooms when they exist |
| 15 | Newsletter signup | Launch |  |
| 16 | Shop the look: tap pieces in a room photo | Launch | Casamia's signature feature |
| 17 | Fabric swatch request, sent free to the customer's home | Phase 2 | Suggested addition |
| 18 | Book a free design consultation | Phase 2 | Suggested addition |
| 19 | Gift cards | Phase 2 |  |
| 20 | View in your room (3D or AR) | Later | Costly; only for best sellers |

### Admin

| # | Feature | When | Notes |
|---|---|---|---|
| 1 | Dashboard: sales, orders, top products, low stock | Launch |  |
| 2 | Products: add and edit, variants, photos, bulk upload | Launch | Arabic and English text per product |
| 3 | Categories, rooms and collections | Launch |  |
| 4 | Inventory and stock alerts | Launch | Made-to-order items carry a lead time instead of stock |
| 5 | Orders: status updates, invoices, refunds and returns | Launch |  |
| 6 | Customers and their order history | Launch |  |
| 7 | Discounts, coupons and sale campaigns | Launch |  |
| 8 | Delivery zones and shipping fees by governorate | Launch |  |
| 9 | Banners and homepage content editing | Launch |  |
| 10 | Review moderation | Phase 2 |  |
| 11 | Reports and exports | Launch |  |
| 12 | Staff accounts with roles and permissions | Launch |  |
| 13 | Delivery and assembly scheduling | Launch | Suggested addition: book a day and time slot per order |
| 14 | Abandoned cart reminders by WhatsApp or email | Phase 2 | Suggested addition |

Because Casamia has its own workshop, the admin also needs: a production queue of made-to-order pieces with status (waiting, cutting, upholstery, finishing, ready), fabric and wood stock with low-stock alerts, deposits and balance due per order, and a lead-time setting per product.

Order review also needs, in the admin: a review queue for new and custom orders, a deposit amount per order, a button that creates and sends a Paymob payment link by WhatsApp, SMS or email, and a way to record a deposit paid at the showroom.

## Platform options

Casamia will have its own custom website. The recommended approach is a custom storefront on top of an open-source commerce engine. That gives a unique, elegant design and full ownership, without building cart, orders and admin from scratch. The stack below is a suggestion to review with whichever developer or agency builds it.

| Part | Suggested choice | Why |
|---|---|---|
| Storefront (what shoppers see) | Next.js (React), with Arabic right-to-left and English | Fast pages, good for Google search, fully custom design |
| Commerce engine and admin | Medusa (open source, Node.js) on a PostgreSQL database | Products, variants, carts, orders, discounts and an admin dashboard ready to extend; no per-order platform fee |
| Payments | Paymob, connected directly | Egyptian cards, Meeza, Apple Pay and installments |
| Shipping | Courier APIs for small items, Casamia's own team or a freight partner for furniture | Tracking numbers and fees by zone inside the admin |
| Images | An image CDN such as Cloudinary | Sharp, fast product photos on phones |
| Messages | SMS and WhatsApp Business API | Order and delivery updates |
| Hosting | Vercel for the storefront, a managed cloud server for the engine and database | Reliable, scales during sales |

**What custom means in practice**

- Builder: Adel, a software engineer, with Claude as a coding partner. No agency or hiring needed for version 1.
- Effort: about 4 to 5 months of part-time or 3 months of full-time work for one engineer, plus a freelance designer or a bought design kit for the look.
- Running costs: hosting, image CDN and messaging, roughly $100 to $400 a month at launch (estimate).
- Build in this order: product catalogue and admin, then cart and checkout, then Paymob, then shipping, then accounts and extras.
- A fully hand-written backend (for example NestJS) is possible, but adds about 2 to 3 months and means building the admin too.

Shopify remains a fallback if timing or budget gets tight: plans start at $29 a month billed yearly ([Shopify pricing](https://www.shopify.com/pricing)).

## Payments, delivery and assembly in Egypt

Offer cash on delivery, cards and installments at launch. Furniture orders are large, so installments matter. Paymob covers cards, Apple Pay and the buy-now-pay-later providers valU, Sympl, Souhoola and TRU, and pays the store the full amount up front ([Paymob ](https://developers.paymob.com/paymob-docs/integration-paths/plugins/shopify)[docs](https://developers.paymob.com/paymob-docs/integration-paths/plugins/shopify), [Souhoola](https://apps.shopify.com/souhoola-by-paymob)). On a custom site the developer connects Paymob's API directly. Paymob's fees and approval steps need a call with them.

**Payments at launch**

- Cash on delivery, with an optional deposit for made-to-order pieces
- Card online through Paymob (Visa, Mastercard, Meeza, Apple Pay)
- Installments through valU, Sympl or Souhoola
- Card on delivery, using the delivery team's card machine

**Delivery and assembly**

- Nationwide delivery from day one, priced by zone: Greater Cairo, Alexandria and the North Coast, Delta and Canal cities, Upper Egypt, and Red Sea and Sinai
- Large furniture: Casamia's own team in Greater Cairo and Alexandria, and a furniture freight partner elsewhere, with assembly included
- Textiles and small accessories: a courier company with a tracking number, delivered in about 2 to 5 days
- Lead time shown on every product and adjusted by the customer's governorate at checkout
- The customer books a delivery day after ordering; WhatsApp updates on the way
- Returns within 14 days for unused items; textiles only if sealed, for hygiene

Also needed before launch: a commercial register and tax card, a business bank account for payouts, and terms, privacy, returns and warranty pages.

## Brand direction

"Casamia" means "my home" in Italian, which suggests a warm, Mediterranean look that is calmer and more refined than Ariika's. Adel's first priority is that it feels very elegant. The directions below are a starting point; three design samples will be shown to choose from:

|  | A. Mediterranean warmth | B. Quiet modern |
|---|---|---|
| Feel | Sunlit, natural, relaxed | Minimal, gallery-like, calm |
| Colours | Warm white, oak, terracotta, one deep blue accent | Off-white, stone grey, black, one muted green accent |
| Type | An elegant serif for headings, a clean sans for text, a matching Arabic typeface | A refined sans throughout, with a matching Arabic typeface |
| Photography | Real rooms in daylight, plants, linen, textures | Clean studio shots, strong shadows, a few room scenes |

What makes it feel more elegant than Ariika, whichever direction you pick:

- More white space and larger photos; never more than four products in a row
- One photography style across the whole catalogue
- Few sale badges and pop-ups; one campaign at a time
- Short, warm product descriptions in both languages, written rather than translated
- A simple logo: the word Casamia, with an Arabic version for the Arabic site

To do: logo, colour and type guide, photo shoot brief, and the Instagram and TikTok handles.

## Launch roadmap

_(diagram in the original doc)_

Design and build overlap, and each phase ends with a gate. The slowest steps outside development are usually Paymob approval, the photo shoot and the freight partner contract, so start all three in the first month. Week counts are estimates for a small team.

## Open questions for Adel

1. Make, import or resell?
   - Answer: Casamia sells only its own products, made in its own workshop.
2. Which market and cities?
   - Answer: All of Egypt.
3. What does Casamia sell?
   - Answer: Furniture, furniture accessories, and pillows, blankets and other textiles.
   - Later (5 Dec 2026): also mattresses, tableware, tables and TV units (see `decisions.md`).
4. Which rooms at launch?
   - Answer: All of them: living, bedroom, dining and outdoor.
5. Product options?
   - Answer: Standard fabrics and sizes, plus custom choices on request.
6. Shopify or custom?
   - Answer: A custom website, built by Adel with Claude's help, on Next.js and Medusa. Code on GitHub.
7. Commercial register, bank account and payments?
   - Answer: Both ready. Payments go through Paymob.
8. Brand look?
   - Answer: Very elegant. Adel picks from design samples.
9. Photos and showroom?
   - Answer: Product photos and a physical showroom already exist. Logo comes later.
10. Deposits?
   - Answer: An admin reviews each order first, then may ask for a deposit by payment link or at the showroom.
11. Budget for content?
   - Answer: AI tools for most content and design work.
12. Target launch date?
13. Roughly how many products at launch?
14. Logo: design it later, with Claude's help.

