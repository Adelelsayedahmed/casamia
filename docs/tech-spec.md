> Exported from the Claude Doc "Casamia technical spec" (https://claude.ai/artifact/5JfLjGvuJzZcKJjvVwzHPn) on 2026-12-05. Diagrams are not included.
> Hosting is now DECIDED (Oracle Cloud Always Free + Docker Compose), even where a table still says "To decide". Medusa is now 2.23.2. See `decisions.md` for the consolidated list.

# Casamia technical spec

2026-12-05 · @Adel Elsapagh

## Summary

Casamia runs on a Next.js storefront and a Medusa v2 commerce backend on PostgreSQL, with Paymob for payments. The stack is settled. What is still open is a set of business rules that change the data model and the order flow, mainly how custom orders are priced, when money is taken, and how delivery is charged. Those questions are in **Requirement decisions, with the answers so far**.

Most pieces are made to order in Casamia's own workshop. Checkout follows ariika.com (Adel, 13 Dec 2026): every product is paid in full, online through Paymob or cash on delivery, with no deposit and no review before paying. Like Ariika, the team may ask for a payment (30% by default) before a cash-on-delivery order proceeds, custom sizes included; it decides each order (`decisions.md`, Orders and money).

## Tech stack

Everything is TypeScript, so one language covers the storefront, the backend and the admin extensions. Versions are the current stable releases as of this date; pin them when the repos are created.

| Layer | Choice | Version | Why | Status |
|---|---|---|---|---|
| Storefront | [Next.js](https://nextjs.org/blog) (App Router, React Server Components) | 16.5 (released 2 Dec 2026) | Server-rendered pages for SEO, built-in image optimisation, Arabic/English routing | Agreed |
| Commerce backend | [Medusa](https://github.com/medusajs/medusa/releases) | 2.23.2 | Open source, products, variants, carts, orders, admin dashboard, and custom modules for the made-to-order flow | Agreed |
| Database | PostgreSQL | 16 or newer | Required by Medusa | Agreed |
| Cache and job queue | Redis | 7 | Medusa uses it for events, workflows and scheduled jobs in production | Recommended |
| Payments | [Paymob](https://developers.paymob.com/paymob-docs) Intention API, Unified Checkout, Payment Links | current | Cards, Meeza, Apple Pay, wallets, valU and other installments. No Medusa plugin exists, so we write a small Medusa payment provider | Agreed |
| Styling | Tailwind CSS with the mockup's design tokens | 4 | Fast to match the approved mockup, RTL support with logical properties | Recommended |
| Product images | Cloudflare R2 (S3 API, can switch to Amazon S3), served through Cloudflare's CDN | n/a | Medusa stores file links, Next.js resizes for each screen | Recommended |
| Transactional email | Resend over SMTP (nodemailer, a Medusa notification provider); emails are plain React elements with inline styles (React Email's components were deprecated) | n/a | Order confirmation, status updates, cancellation requests, sign-in links, the newsletter's welcome (also on WhatsApp later). A failed email is sent again every 10 minutes for 24 hours. On a computer and in CI, Mailpit catches every email | Built in feature 003; Resend account pending |
| WhatsApp | Meta's WhatsApp Business Platform (Cloud API), no SMS | n/a | Sign-in codes and order updates on WhatsApp, updates also by email; no WhatsApp means an email link (`decisions.md`, Adel, 15 Dec 2026) | Agreed |
| Search | Medusa's product search at launch, Meilisearch later | n/a | A catalogue under a few hundred products does not need a search server | Recommended |
| Analytics | GA4 through Google's own script; Meta through one image per event, without Meta's script, which would have sent the private address of an order's page. Nothing at all before the visitor's yes | n/a | Ads on Instagram and Facebook are the likely main channel | Built in feature 006; the two accounts pending |
| Hosting | Oracle Cloud free tier, everything in Docker Compose, Cloudflare in front | n/a | See Hosting options | Agreed (Adel, 5 Dec 2026) |
| Code | GitHub, one monorepo | n/a | GitHub is already connected | Agreed |

## Architecture

_(diagram in the original doc)_

The storefront and the admin never talk to Paymob, the courier or the database directly; the Medusa backend does, so all business rules live in one place. Code lives in one GitHub monorepo with two apps, `apps/storefront` (Next.js) and `apps/backend` (Medusa, including the custom modules and admin widgets), plus `packages/` for shared types and design tokens.

## Order flow

_(diagram in the original doc)_

Each box is an order status the customer sees on their order page and gets a message for (WhatsApp and email). Since 13 Dec 2026 checkout follows ariika.com: every product, furniture or in stock, is paid in full, online through Paymob or cash on delivery, with no deposit and no review; the team may ask for a payment before a cash-on-delivery order proceeds (it decides each order, custom sizes included). The diagram's review, deposit and balance steps no longer apply. An order is a real Medusa order from the start, not a draft order (`decisions.md`, Orders and money). An unpaid payment link expires after a set number of days, and the admin can send it again.

## Product model

A product has a small set of standard options that become Medusa variants. A custom size never becomes a variant: the product's size rule prices it and the order line keeps the measurements (`decisions.md`, Products). This keeps prices and stock exact for standard pieces.

| Concept | How it is stored | Example |
|---|---|---|
| Category | Medusa category tree: groups, with rooms inside Furniture (starting structure in `decisions.md`), and categories under them where needed, all made in the admin (D6) | Furniture > Living, Furniture > Dining, Mattresses, Tableware, Textiles |
| Colour and material | Medusa product tags of kind colour or material, the shop's filters (feature 002, D10) | Green, Beige, Velvet, Oak |
| Collection | Medusa collection, for edits and campaigns | Winter sale, Picked for you |
| Standard size | Product option, becomes a variant | 3-seater 220 cm, 4-seater 260 cm |
| Fabric or finish | Medusa's shared option "Fabric": one library of fabrics with photos; each product ticks the fabrics it offers, and each size in each fabric is a variant with its own price (feature 002, D9) | Bouclé ivory, Linen sand, Velvet olive, Walnut, Oak |
| Price | One EGP price per variant, sale price through Medusa price lists | EGP 68,000, sale EGP 59,000 |
| Custom request | Line-item metadata: custom length, width and height in cm, and notes. Custom sizes are size rules in the admin; each product picks one or none (to start: Sofa, size = volume, L × W × H; Mattress, size = area, W × L); a sofa between two standard sizes moves in a straight line between their prices; a mattress takes the bigger size's price, scales by area past the biggest; each side 70–300 cm (`decisions.md`, Products) | 220 × 95 × 80 cm at EGP 68,000, custom 242 × 100 × 85 cm = EGP 83,658 |
| Lead time | `product_detail` module, with the delivery class (parcel or team) and care notes, shown on the product page (feature 002, D7) | Made to order in 4 to 6 weeks |
| Ready to ship | Variant with stock above zero | Pillows, throws, decor |
| Made to order or sold from stock | `product_detail` module, one choice per product (never by category); it sets Medusa's "Allow backorder" and "Managed inventory" on the variants, so a piece sold from stock shows "Sold out" at 0 (feature 002, D7) | A sofa; a cushion |
| Dimensions and weight | Variant fields, used for delivery pricing | 220 x 95 x 80 cm, 65 kg |
| Arabic and English text | Translations per product, option and category | Name, description, care notes |
| Look | `look` module: a room photo with a pin on each piece, linked to the products (feature 002, D14) | The lakeside living room |
| Review | `review` module, linked to its product and its order: waiting, approved or rejected; approved ones on the product's page, those switched "On homepage" on the homepage (feature 002, D15) | A review of the Nile sofa from order #12, approved |

Fabric swatches are a separate small product (free or paid) so a customer can order samples before a large piece: the product at the web address `fabric-swatches`, with the Fabric option (feature 002, D16).

## Payments with Paymob

As built in feature 004 (`specs/004-paymob-payments/`; `contracts/paymob.md` has every call). One Medusa payment provider for Paymob (`pp_paymob_paymob`) takes every online payment, at checkout and on orders the team asks a payment for, so all of them land on the same order record.

- **Paying at checkout:** "Place order and pay" holds the bag, its pieces and its code for up to 30 minutes, asks Paymob's [Intention API](https://developers.paymob.com/paymob-docs/developers/intention-apis/overview) for a payment of the exact total, and sends the shopper to Paymob's own page (Unified Checkout). The order is placed only once Paymob confirms. A declined or closed page places nothing and keeps the bag.
- **Confirmation:** Paymob's signed notice to `/hooks/paymob` (HMAC-verified), or its answer to the backend's own authenticated question (Adel, 24 Dec 2026): the page back from Paymob asks after 20 seconds, and a job asks every 5 minutes, so a lost notice loses nothing. The customer's return page never confirms a payment. The amount, currency and order must match, and each transaction counts once.
- **Money that can't be used** (the bag changed, or its piece sold out meanwhile) goes back by itself. A second payment on an order is recorded on it, and the team is told to refund it.
- **Request payment:** on an order with money still to pay the admin presses "Request payment" (30% by default; the amount can be changed). The customer gets a private link by email, and the team can send it on WhatsApp; the link opens the shop's pay page, then Paymob's. This replaces hand-made [payment links](https://developers.paymob.com/paymob-docs/integration-paths/no-code/payment-links) from the Paymob dashboard.
- **Payments by hand:** cash or card machine at the showroom, cash on delivery and bank transfers are recorded on the "Casamia order" panel, each with its day and who recorded it.
- **Refunds and cancelling:** started from the "Casamia order" panel: online money through Paymob's refund API, matched by Paymob's own number; money paid by hand by bank transfer, recorded once sent. Cancelling a paid order can keep up to 30%. Medusa's own capture, refund and cancel of a paid order are closed.
- **Methods:** cards (Visa, Mastercard, Meeza), Apple Pay, mobile wallets, and installments with valU, souhoola and seven (Adel, 15 Dec 2026; `decisions.md`, Payments display). The ones with an integration id in the server's settings are offered.
- **Settings:** `PAYMOB_*` in the server's `deploy/.env`, typed by Adel (`deploy/README.md`, "Paying online"). Without the secret key, checkout offers cash on delivery only.
- **Trying it:** a stand-in for Paymob (`tools/paymob-stand-in`) runs on a developer's computer, in CI and in the deploy tests; Paymob's own test mode runs on staging.

No card data touches our servers, so PCI scope stays with Paymob.

## An order's terms, and a person's data

As built in feature 006 (`specs/006-launch-prep/`).

- **Policy and help pages:** nine pages and the seller's details, in both languages, changed by the owner on the back office's "Pages". They are parts of the `site_content` module, as the homepage is.
- **What was agreed to:** each order remembers which wording of six of them it was placed under. That wording is kept in `site_content_version`, and the "Casamia order" panel opens it in the customer's language. The "Order placed" email ends with the days, the warranty, the links and the seller's details.
- **Cookies:** "Accept", "Decline" or "Choose", with one switch for measuring and one for adverts. The answer is a cookie on the visitor's own device for 6 months; the shop keeps nothing. Orders' pages, payments and the account are never told of.
- **A person's data:** `deploy/person.sh` gives a copy of everything held under an email, or erases it. Orders and payments stay for the accounts, without the person's name or how to reach them.

## Delivery across Egypt

Large furniture and small items need two different delivery methods, so each product carries a delivery class.

| Delivery class | Items | Who delivers | Price rule |
|---|---|---|---|
| Parcel | Pillows, throws, small decor | Courier with an API, such as [Bosta](https://bosta.freshdesk.com/en/support/solutions/articles/36000414774-bosta-integrations) | The governorate's one delivery fee, the same for every order (`decisions.md`, Delivery) |
| Furniture | Sofas, beds, tables, storage | Casamia's own truck or a freight partner, with assembly | The same fee: an order pays its governorate's fee once, whatever it holds |

- The checkout asks for governorate, city or area, street, building, floor, apartment, landmark and a mobile number, because Egyptian addresses need all of these.
- Medusa stores the 27 governorates as zones, each with one delivery option whose price is the governorate's fee, typed on the back office's "Delivery fees" page (feature 003). A governorate with no fee yet offers WhatsApp instead of "Place order". Free-delivery offers waive the fee (`decisions.md`, Delivery). The delivery class is not used for the fee.
- The delivery day is agreed on the phone, so the team sets it on the order and the customer gets an email (feature 005). One order is one delivery: everything arrives together.
- A courier's name and the link to follow the parcel are typed on the order and shown on the order's page. Reading them from a courier's API can come later.

## Languages, SEO and speed

- **Two languages:** URLs carry the language, `/en/...` and `/ar/...`, with the HTML direction switched to right-to-left for Arabic. Layout uses CSS logical properties, so one stylesheet serves both. Arabic type follows the mockup's Arabic pairing.
- **Currency:** EGP only, prices shown as "EGP 68,000" in English and "68,000 ج.م" in Arabic.
- **SEO:** server-rendered pages, product structured data (price, availability), a sitemap per language, hreflang links between the two languages, and clean URLs: `/en/products/nile-sofa`, `/en/shop/living`, `/en/collections/winter-edit` (`decisions.md`, Page addresses).
- **Shared links and search (feature 006):** every public page has its own title, line and photo for WhatsApp, Facebook and the like, and tells search engines what it shows: the piece with its price, the shop and its showroom, and where a page stands in the shop. Until `SITE_INDEXABLE=true` the whole site stays out of search engines.
- **Speed targets:** Largest Contentful Paint under 2.5 s on a mid-range phone over 4G, images served as WebP at the right size (AVIF saved little and took the server four times longer), and the hero slideshow loading only its first photo up front.
- **Accessibility:** keyboard use, visible focus, alt text on every product photo, and reduced motion for people who turn animations off.
- **Checked on every kind of page:** `apps/storefront/e2e/every-page.ts` lists them all, and a page left out of the list fails. Each is checked in both languages for speed on a slow phone, for accessibility, and for anything cut off at 320 px or with the text at 200%. Any browser test fails when a page throws an error.

## Admin and back office

The Medusa admin dashboard covers products, prices, customers, orders and discounts out of the box. Casamia's own workflow is built on it, in features 002 to 005 (the owner's guide is `apps/backend/src/admin/README.md`):

| Need | Built as |
|---|---|
| Staff roles | Owner, Sales and Workshop, one role each, kept in the `staff` module and checked on every request to the backend; the menu shows each role only its pages. People are invited by email on the Team page and switched off there, never deleted. Medusa's own roles module needs a paid licence and is not used |
| An order's stages: placed, in production, quality check, ready | `order_progress` module, moved from the "Casamia order" panel or the workshop's list, which shows no customer details and no prices. The customer follows on the order's page and by email |
| Who did what, and when | `team_change` module: one line for each change, shown on the order as its timeline |
| Schedule delivery and assembly | A day, hours, who brings it and a note on the order; the Deliveries page lists what is ready and what is planned, and prints a day's sheet for the driver. A courier's name and link are typed by hand |
| Consultation bookings (showroom, home, video) | `consultation` module: the booking drawer on the site, and a page with a list, a week and a month. The owner sets how many can be held at the same time |
| Policy and help pages, the seller's details | The same module, on the "Pages" page (feature 006) |
| Homepage content | `site_content` module and the "Homepage content" page: twelve parts, each in both languages, with photos and their point of focus. The site shows a change within 5 minutes, and keeps its last copy when the backend is away |
| Returns | `return_request` module: asked for on the order's page or by the team, answered, received back into the stock, and refunded by the owner through feature 004's refunds |
| Reports | One page for the owner: orders, money collected and refunded by way of paying, best sellers and what is still to pay, for any days, also as a CSV file. Worked out each time with the orders' own money code; nothing is stored |
| Ask a cash-on-delivery customer for a payment before the order proceeds (30% by default; no order review: checkout follows Ariika, `decisions.md`) | "Request payment" on the order's panel (feature 004) |
| Fabric and finish library | Admin page for swatches with photo and name; each size in each fabric has its own price on the product (Adel, 15 Dec 2026) |

**Closed in Medusa's own admin**, because the shop's rules would be passed by: capturing, refunding and cancelling a paid order, fulfilling or shipping one by hand, Medusa's returns and exchanges, and draft orders. What stays open is checked: "Edit order" and the address on an order are kept only as the shop can read them (feature 005, T132).

## Requirement decisions

Adel answered these on 5 Dec 2026. Delivery fees (6): one fee per governorate for every order,
furniture and small items alike (Adel, 13 and 15 Dec 2026); the amounts and when delivery is free
are still open.

| # | Question | Decision | What it means for the build |
|---|---|---|---|
| 1 | Does a customer pay anything at checkout? | Yes, the full price, as on ariika.com (Adel, 13 Dec 2026): "Pay online" (cards, Apple Pay, wallets, and installments with valU, souhoola and seven, through Paymob) or "Cash on delivery", for every product. Was: furniture is a request with an optional deposit. | One checkout for every basket. No review before payment. Cash on delivery shows a note; the team may ask for a payment before such an order proceeds. |
| 2 | How big is the deposit? | No deposit at checkout (13 Dec 2026). When the team asks a cash-on-delivery customer for a payment first: 30% by default, changeable per order. Was: a 30% deposit on every furniture order. | A store setting for the default; the order stores the amount actually requested. |
| 3 | Custom fabrics and sizes? | No custom fabrics. Custom size only. | Fabric is always a standard option. Custom sizes are size rules in the admin, picked per product (Adel, 15 Dec 2026); to start Sofa (size = volume, length × width × height) and Mattress (size = area, width × length) (`decisions.md`, Products). Sofas: between two standard sizes the price moves in a straight line between their prices; smaller than the smallest keeps its price; bigger than the biggest scales its price. Mattresses: between two standard sizes, the bigger one's price; bigger than the biggest scales its price by area; each side 70–300 cm. |
| 4 | How are fabrics and finishes set up? | One shared fabric library; each product picks which of its fabrics it offers. | Same fabric photo and name everywhere, edited once. |
| 5 | How do customers sign in? | Guest checkout with mobile number, account optional. | Phone number is required at checkout; accounts use email or mobile. A mobile gets its code on WhatsApp, not SMS; without WhatsApp, an email link (Adel, 15 Dec 2026). Feature 003 built the email link (30 minutes, once); WhatsApp codes come with the Meta account. |
| 6 | How is furniture delivery charged? | Each governorate has its own fee (Adel, 13 Dec 2026); amounts later. | Build zone pricing per governorate so any rule fits. |
| 7 | Can the balance be paid on delivery? | Yes, cash is accepted on delivery. | Delivery team records the cash payment on the order; the order closes when it is marked paid. |
| 8 | Where does it run? | Oracle Cloud free tier first, in Docker, easy to move later. | See Hosting plan. |
| 9 | Who edits homepage content? | Content page in the Medusa admin, with the layout itself in code. | Admin edits photos, sale banner and top-bar line; section order and design stay in code. |
| 10 | Extras at launch | Wishlist (signed-in customers only), WhatsApp link in the footer (no floating button: Adel, 13 Dec 2026), product reviews. | Medusa has no built-in wishlist or reviews, so both are small custom modules. Reviews: only verified buyers with a delivered order, each approved by an admin before it shows. |
| 11 | Egyptian Tax Authority e-receipts | Handled outside the site. | No tax-authority integration in the build. |
| 12 | Catalogue size and launch date | About 100 products; date not set. | No search server needed; Medusa's own search is enough. |

## Hosting options

All three can run in a European region, the closest to Egypt. Costs are approximate monthly figures for a store of about 100 products and normal traffic.

| Option | What runs where | Approx. cost per month | What you look after |
|---|---|---|---|
| A) Vercel + Railway | Storefront on Vercel Pro; Medusa server, worker, PostgreSQL and Redis on [Railway](https://docs.railway.com/pricing/plans) Pro (USD 20 including USD 20 of usage, then about USD 10 per GB of RAM) | USD 40 to 70 | Deploys from GitHub, backups are a setting. Little server work. |
| B) One VPS with Docker | Everything on one server with 4 to 8 GB RAM | USD 10 to 30 | Security updates, backups, SSL, monitoring, restarts. Cheapest, most of your time. |
| C) Medusa Cloud | Backend, database, Redis and storefront hosting by the Medusa team. A custom storefront domain needs the [Launch plan](https://www.medusajs.com/pricing) | from USD 99 | Almost nothing; upgrades and scaling are handled for you. |

These are the paid options for later. The store starts on option B's setup, on Oracle's free server (next section).

## Hosting plan: Docker on Oracle Cloud free tier

Decision (Adel, 5 Dec 2026): start on Oracle Cloud's Always Free tier, packaged with Docker so the whole store moves to any server later by copying one folder and the database. Images go to Cloudflare R2 (or Amazon S3).

**The server.** Oracle's [Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) Ampere A1 allowance is now 2 ARM CPUs and 12 GB RAM in total (Oracle [halved it on 15 Jun 2026](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)), plus 200 GB of disk and 10 TB of outbound traffic a month. One 2-CPU, 12 GB instance runs everything below with room to spare.

| Container | Image | Job |
|---|---|---|
| caddy | caddy:2 | Reverse proxy, automatic HTTPS for casamia domain, admin and API subdomains |
| storefront | our Next.js image, standalone build | The customer website |
| medusa-server | our Medusa image | Store API, admin API, admin dashboard |
| medusa-worker | same Medusa image, worker mode | Background jobs: emails, Paymob webhooks follow-up, scheduled tasks |
| postgres | postgres:16 | Database, data on a named volume |
| redis | redis:7 | Events, job queue, cache |
| backup | small cron container | Nightly pg_dump, gzipped, uploaded to R2, keeps 30 days |

**How it stays easy to move**

- One `docker-compose.yml` and one `.env` file describe the whole store. Nothing depends on an Oracle-only service.
- GitHub Actions builds the storefront and Medusa images for both ARM (Oracle) and x86 (most other hosts) and pushes them to GitHub's container registry. The server only pulls and restarts.
- All images and uploads live in R2, not on the server, so moving means: new server, copy `docker-compose.yml` and `.env`, restore the latest database backup, point DNS. About an hour.
- Cloudflare sits in front for DNS, CDN and DDoS protection on its free plan, so switching servers is a DNS change with no downtime for cached pages.

**Product images on Cloudflare R2.** Medusa's S3 file provider works with [R2](https://developers.cloudflare.com/r2/pricing) because R2 speaks the S3 API, so switching to Amazon S3 later is a change of four environment variables. R2 is the better start: 10 GB a month free, then USD 0.015 per GB, and no charge for downloads, while S3 charges for every image served. 100 products with about 8 photos each is roughly 1 to 3 GB. Images are served from a subdomain such as `media.` through Cloudflare's CDN.

**Commands on the server** (feature 006; `deploy/README.md`, "Opening the shop", has the steps in order)

| Command | What it does |
|---|---|
| `launch-check.sh` | Reads the shop and says what still stops the opening, and where to put it right. Changes nothing |
| `clear-trial.sh` | Removes the trial's orders, customers and example pieces, after a backup and typed words |
| `move-photos.sh` | Gives the saved photos their final address |
| `person.sh` | A copy of a person's data, or their erasing |
| `set-paymob-keys.sh` | Takes Paymob's keys, typed by Adel (feature 004) |

After the move to the domain, `OLD_SITE_HOST` and `OLD_BACKEND_HOST` keep the old addresses working.

**Risks on the free tier**

- Oracle can reclaim an Always Free instance that sits idle for 7 days (CPU, network and memory all under 20%). Upgrading the account to Pay As You Go, while staying inside the free limits, removes this risk and costs nothing.
- Free ARM capacity is sometimes unavailable when creating the instance ("out of host capacity"); retrying later or in another availability domain usually works.
- One server means no failover. Nightly backups to R2 and the one-hour move plan cover this until traffic justifies a paid host.

## Build phases

Each phase ends with something you can open and click. Timings depend on question 12.

1. **Foundation:** monorepo, Medusa backend with PostgreSQL and Redis, Next.js storefront, both languages, deployed to a staging address.
2. **Catalogue:** categories, products, options, fabric library, product and category pages in the approved design, homepage wired to real data.
3. **Cart and checkout:** cart, checkout (pay online or cash on delivery) with Egyptian address fields, order emails, delivery zones. Built as feature 003 (Dec 2026) with cash on delivery: the bag, checkout, the order page and its emails, cancellation requests, coupon codes and free-delivery offers, accounts with an email link, the wishlist, the newsletter and reviews from delivered orders. Paying online is phase 4.
4. **Payments:** Paymob provider, the "Request payment" link, webhooks, refunds. Built as feature 004 (Dec 2026) and tested with a stand-in; Paymob's own test mode waits for the test keys.
5. **Back office:** staff roles, production stages, delivery scheduling, consultation bookings, homepage content page, returns and reports. Built as feature 005 (Dec 2026).
6. **Launch prep:** built as feature 006 (Jan 2027): the policy and help pages, an order's terms, the cookie notice and measuring, shared links and search engines, the commands for opening the shop, a person's data, and the speed and accessibility checks of every page. What only Adel can bring is still to come: the domain, the accounts (Paymob live, Resend, Google, Meta), a lawyer's reading, the Arabic words read on the sheet (`pnpm words`), and the photos (`docs/photoshoot.md`).

