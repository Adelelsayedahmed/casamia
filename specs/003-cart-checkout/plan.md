# Implementation Plan: Cart and checkout

**Branch**: `003-cart-checkout` (one branch and PR per phase) | **Date**: 2026-12-20 |
**Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-cart-checkout/spec.md`

## Summary

Let people buy, in 7 phases (below), on the 001 and 002 stack:
1. The bag.
2. Checkout with cash on delivery, the governorates' delivery fees, and the first emails.
3. The team handles orders, and customers follow them and can ask to cancel.
4. Coupon codes and free-delivery offers.
5. Accounts with an email link, saved addresses, and the wishlist.
6. The newsletter made real, and reviews from delivered orders.
7. Polish and staging.

The technical approach (`research.md`):
- **Medusa's own commerce models wherever they fit**:
  - cart and order, with Medusa's idempotent order placing;
  - shipping options, one per governorate, for the fees;
  - the manual payment provider for cash on delivery;
  - promotions for coupon codes, with a rounding step of ours, and for free-delivery offers,
    applied by our own bag check;
  - customers and its auth module, with a small `email-link` sign-in provider.
- **Three small modules**: `cancel_request`, `wishlist`, `newsletter`.
- **The storefront**: it reaches the bag only through its own server (route handlers, httpOnly
  cookies), so catalogue pages stay static.
- **The backend owns every amount**:
  - pieces are added through one route;
  - one "bag check" prices everything again (custom sizes, sales, availability) whenever the bag
    or checkout opens and before an order is placed;
  - Medusa's own routes that would skip it are closed.
- **Emails**: React Email templates, sent by the worker through SMTP (Resend on servers, Mailpit
  in tests), with retries.

**The data model** (`data-model.md`, decisions D17–D26 and D26a) was approved by Adel on 20 Dec 2026, the
recommended option in each (https://claude.ai/artifact/KBY4hwuKtUs5ihDfhHb7bp).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict) on Node 24.23.0 LTS, unchanged.

**Primary Dependencies**:
- **Unchanged**:
  - Storefront: Next.js 16.5.1, React 19.3.1, next-intl 4.16.3, Tailwind CSS 4.3.5, zod
    4.6.7, `@medusajs/js-sdk` 2.23.2, `libphonenumber-js` 1.13.18.
  - Backend: Medusa 2.23.2 (cart, order, payment, fulfillment, promotion, customer, auth,
    notification modules), `@medusajs/ui` 4.3.2.
- **New, pinned exactly when added**:
  - Backend: `nodemailer` 10.6.8 (SMTP), `@react-email/render` 2.3.2 with `react` and
    `react-dom` 19.3.1 (templates), `intl-messageformat` 12.2.1 (the emails' texts),
    `libphonenumber-js` 1.13.18 (through `packages/phone`). `@react-email/components` was
    planned and dropped in phase 2 (research R9).
  - A new workspace package `packages/phone` (`@casamia/phone`): the booking drawer's mobile
    checks, moved from the storefront (research R6).
- **Tooling**: Mailpit (`axllent/mailpit`, pinned by digest) in `docker-compose.dev.yml`, CI's
  e2e job and `deploy/tests`.

**Storage**:
- PostgreSQL 16: Medusa's carts, orders, promotions, customers, auth; the three new modules' tables
  (D20, D22, D23, approved).
- Redis: the cache counts the limits; it also carries the event bus that sends emails from the
  worker.
- Storefront cookies (research R2).

**Testing**: as 002:
- Vitest 5.1.2 (storefront, packages).
- Jest 30.5.2 with Medusa's runners against Postgres and Redis (backend; admin panels with Testing
  Library).
- Playwright 1.65.2 with `@axe-core/playwright` 4.14.1, in English and Arabic at 375, 768, 1440
  and 2560 px.
- Plus Mailpit, read by the e2e and integration tests for every email (research R17).

**Target Platform**: unchanged (linux/arm64 and linux/amd64 containers; current mobile and
desktop browsers).

**Project Type**: web application (Medusa backend with admin, Next.js storefront).

**Performance Goals**:
- The bag and checkout show content within 2.5 s on a mid-range phone over 4G (SC-011).
- A first purchase from a full bag in under 3 minutes (SC-001).
- A new order in the back office within 1 minute (SC-006).
- 95% of confirmation emails within 2 minutes (SC-005).

**Constraints**:
- The backend owns every amount; a price, discount, fee or total from the browser is never used
  (SC-003).
- Whole pounds, VAT included, rounded half up.
- One order per placing (SC-004).
- RTL with logical properties.
- No category or collection in code.
- Customer pages not indexed and never cached.
- Reduced motion.
- Coverage ≥ 99%, 100% on money code, no workarounds.
- Free-tier server (2 OCPU, 12 GB).

**Scale/Scope**:
- About 100 products and a few orders a day.
- 9 user stories, 48 functional requirements.
- 10 new storefront pages and a panel, 3 new admin pages ("Codes and offers" holds codes and
  free-delivery offers), 2 new admin panels, 9 emails.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan complies | Result |
|---|---|---|
| I. Backend owns business rules | Every price, discount, fee, total and VAT is worked out in the backend (`contracts/pricing.md`). Pieces go in through one route, the bag check prices everything again, and placing compares the total (R3, R4, R7). Delivery fees are configuration for all 27 governorates (R5). Everything is built as modules, workflows, subscribers, routes and panels; Medusa core is never patched. | Pass |
| II. Paid in full, confirmed safely | Every product is paid in full; cash on delivery with the fixed note. A payment is marked paid only when staff record the cash ("Capture payment"); nothing the customer does marks it. Cancellations are requests the team reviews (D20). "Pay online", "Request payment", showroom payments and refunds come with feature 004, before launch; nothing launches between features. | Pass (004 completes it) |
| III. Bilingual and RTL | Every new page under `/en` and `/ar`; emails in the checkout's language, `dir="rtl"`; Arabic governorate names; Western digits in prices. | Pass |
| IV. Quiet luxury, true to design | Every new page, panel and email is shown to Adel as samples before it is built (FR-044). Every new text is asked admin-or-code (`docs/content-model.md`). The bag and checkout follow the mockup's tokens and type. | Pass |
| V. Thoroughly tested | Totals, VAT, fees, coupon amounts and rounding at 100%, every `pricing.md` example a test. Order status changes (placed → delivered or cancelled, paid) are tested. Unit, integration, e2e and axe tests in every phase. Emails are read from Mailpit, never mocked. No exclusions added. | Pass |
| VI. Simple and portable | No new service in production: emails through any SMTP server, Resend's included. Mailpit runs only in development and tests. Three small modules, no new database; everything else is Medusa's own. | Pass |
| Security | Secrets (SMTP) only in `.env`. Order pages need a key that is never stored, and Medusa's public order route is closed. Limits on sign-in links, sign-ups and placing. Customer pages are `noindex` and `no-store`. Until staff roles arrive (005), only the owner's account can see customer data. | Pass |
| Data Model Decisions | D17–D26 and D26a approved by Adel (20 Dec 2026). Any change goes back to him before a migration. | Pass |
| Development workflow | One PR per phase, in order; CI gates; the stack is unchanged (Resend is in it). | Pass |

**Post-design re-check (after Phase 1)**: no violations. The design adds three small modules, a
sign-in provider, an email provider and a shared package. Everything else is Medusa's own models,
and the storefront stays a Store API client.

## Project Structure

### Documentation (this feature)

```text
specs/003-cart-checkout/
├── plan.md              # this file
├── research.md          # Phase 0: decisions R1–R19
├── data-model.md        # Phase 1: data model, D17–D26 approved
├── quickstart.md        # Phase 1: run-and-check per phase
├── contracts/
│   ├── routes.md        # new pages, route handlers, cookies
│   ├── store-api.md     # the bag, checkout, orders, accounts, newsletter; Medusa routes closed
│   ├── admin-api.md     # Delivery fees, Codes and offers, Newsletter; the order, Store panels
│   ├── pricing.md       # totals, VAT, coupon rounding and its examples (money code)
│   └── emails.md        # the nine emails, when and to whom
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks (not created here)
```

### Source Code (repository root)

```text
packages/phone/                     # @casamia/phone: mobile checks moved from the storefront (R6)

apps/backend/src/
├── modules/
│   ├── cancel-request/             # D20
│   ├── wishlist/                   # D22
│   ├── newsletter/                 # D23
│   ├── smtp-email/                 # notification provider: SMTP through nodemailer (R9)
│   └── email-link-auth/            # auth provider "email-link" (R10)
├── emails/                         # React Email templates (contracts/emails.md); their texts in
│                                   # messages/en.json and ar.json (constitution III)
├── lib/
│   ├── bag-money.ts                # totals, VAT, coupon sharing and rounding (money, 100%)
│   ├── delivery-offers.ts          # does an offer fit the bag (money, 100%, R19)
│   ├── bag-check.ts                # today's prices, custom sizes again, unavailable lines (R4)
│   ├── bag-view.ts · order-view.ts # the answers of contracts/store-api.md
│   ├── checkout-details.ts         # the contact and address checks (D17)
│   ├── order-key.ts                # page key and its hash (R8)
│   ├── send-email.ts               # one email per event, with its idempotency key (R9)
│   └── limits.ts                   # counts in the cache module (R18)
├── links/                          # cancel request → order; wishlist item → customer, product
├── api/
│   ├── middlewares.ts              # closed Medusa routes; quantities 1–99; whole pounds
│   ├── store/
│   │   ├── carts/[id]/{bag-lines,check,coupon,place}/route.ts
│   │   ├── delivery-fees/route.ts
│   │   ├── order-pages/[id]/[key]/{route,cancel-request,reviews}.ts
│   │   ├── sign-in-links/route.ts
│   │   ├── customers/me/{bag,bag/join,orders-all,orders/[id],wishlist}/…
│   │   └── newsletter/{route,unsubscribe}.ts
│   └── admin/
│       ├── delivery-fees/ · coupon-codes/ · delivery-offers/ · newsletter/
│       ├── orders/[id]/{casamia,mark-delivered}/ · cancel-requests/[id]/{accept,decline}/
│       └── casamia-settings/
├── workflows/                      # add bag line, bag check, place order, delivery fees,
│   │                               # coupon codes, delivery offers, mark delivered, cancel request
│   └── hooks/round-coupon.ts       # refreshCartItemsWorkflow.beforeRefreshingPaymentCollection
├── subscribers/                    # order placed / canceled, delivery created, cancel requests,
│                                   # sign-in link, newsletter: send the emails
├── jobs/resend-failed-emails.ts    # every 10 minutes, up to 24 hours (R9)
├── admin/
│   ├── routes/                     # Delivery fees, Codes and offers, Newsletter
│   └── widgets/                    # Casamia order (order page), Casamia settings (Store page)
└── workflows/seed/ensure-region.ts # + the manual payment provider on the Egypt region

apps/storefront/src/
├── app/[locale]/
│   ├── bag/page.tsx · checkout/page.tsx · orders/[id]/[key]/page.tsx
│   ├── account/{page,sign-in,sign-in/link,orders/[id],addresses,wishlist}/…
│   └── newsletter/unsubscribe/page.tsx
├── app/api/
│   ├── bag/{route,lines,lines/[lineId],coupon}/route.ts
│   ├── checkout/{details,place}/route.ts
│   ├── orders/[id]/[key]/{cancel-request,reviews}/route.ts
│   ├── account/{sign-in-link,sign-out,addresses}/…
│   ├── wishlist/… · newsletter/route.ts
├── components/
│   ├── bag/                        # BagLines, BagTotals, AddedPanel, CouponField, BagCount
│   ├── checkout/                   # ContactFields, AddressFields, GovernorateFee, CashNote, Place
│   ├── order/                      # OrderView, Status, AskToCancel, ReviewForm
│   ├── account/                    # SignIn, OrderList, Addresses, Wishlist, AccountLink
│   ├── product/AddToBag.tsx        # 002's button, now adds (and Save to wishlist)
│   └── layout/Newsletter.tsx       # 001's form, now saved
├── lib/bag/                        # cookies, backend calls, BagView schema (zod)
└── lib/routes.ts                   # bag, checkout, orders, account, unsubscribe built
```

**Structure Decision**: the 001 monorepo, unchanged except for one shared package. Backend
additions follow Medusa's folders. Storefront additions sit beside the catalogue code; browser
tests stay in `apps/storefront/e2e`, with Mailpit read through a small helper.

## Phases (one PR each, in order)

Each phase:
- starts with samples for Adel (the pages, panels and emails it adds), the admin-or-code questions
  for its texts, and, where it adds a table, the approved data model;
- ends with the quickstart checks green.

1. **The bag** (US1):
   - backend: the `bag-lines` and `check` routes, quantities 1–99, Medusa's add route closed;
   - storefront: the bag cookie and route handlers, the "added" panel, the `/bag` page, "Bag (n)",
     price changed, sold out and unavailable lines;
   - "Add to bag" and the header's Bag link become real.
2. **Checkout and the order** (US2, the fees of US3):
   - back office: the manual payment provider in the seed, the "Delivery fees" page (D18), the
     "Casamia settings" panel (D24);
   - `packages/phone`;
   - the checkout page (D17), the `place` route (R7), the order page with the confirmation (D21),
     and Medusa's order route closed;
   - the "Casamia order" panel (address parts, language, custom sizes);
   - email set-up (SMTP provider, Mailpit, React Email, retries), with the order placed and new
     order emails.
3. **Handling and following orders** (US3, US4):
   - "Mark delivered", "Capture payment" shown as "to collect";
   - cancelling, and the `cancel_request` module (D20) with Ask to cancel, Accept and Decline;
   - the order page's statuses;
   - the cancelled, declined, delivered and request emails.
4. **Coupon codes and free-delivery offers** (US5): the "Codes and offers" page (D19, D26), the
   `coupon` route and the rounding hook (`contracts/pricing.md`), the offers in the bag check
   (R19), the field in the bag and at checkout, the fee crossed out and "Free", and the code or
   offer on orders and emails.
5. **Accounts and the wishlist** (US6, US7):
   - the `email-link` provider and the sign-in pages, 30-day sessions, the account's orders (guest
     orders by email);
   - addresses, with checkout filled in;
   - the bag on several devices (R11);
   - the `wishlist` module (D22) and its pages;
   - the header's Account link becomes real.
6. **Newsletter and reviews** (US8, US9): the `newsletter` module (D23), the footer saving, the
   welcome email, the unsubscribe page, the "Newsletter" page with CSV; and the review form on
   delivered orders.
7. **Polish and staging**:
   - the sweep at 4 widths in both languages, a keyboard-only purchase, SC-001 and SC-011;
   - deploy: the SMTP settings in `deploy/.env.example` and the server, Mailpit in `deploy/tests`,
     the post-deploy check (bag and checkout answer);
   - staging updated when Adel says so, then his review (SC-012).

## Complexity Tracking

| Difference from the constitution | Why | Closed by |
|---|---|---|
| Checkout offers cash on delivery only, not "Pay online" too (principle II) | Paying online through Paymob is its own feature, 004, as `docs/phases.md` sets it | Feature 004, before launch; nothing launches between features (spec Assumptions) |

## Decided and open

- **Decided in the spec** (Adel, 20 Dec 2026):
  - email-link sign-in now, WhatsApp later;
  - one mobile, from any country;
  - coupon codes include sale prices;
  - payments before delivery wait for feature 004.
- **Decided** (Adel, 20 Dec 2026): the data model D17–D26, the recommended options (`data-model.md`).
- **Decided** (Adel, 20 Dec 2026): free-delivery offers, with optional conditions (minimum order,
  governorates, dates, code, categories or collections) and, for a mixed bag, every piece from the
  offer's categories (spec Clarifications); kept as Medusa promotions on the "Codes and offers"
  page (D26 A), each offer's name beside its conditions (D26a A).
- **Chosen in the plan**: the small open points of `/speckit-clarify` (research R18): links work
  30 minutes, sessions last 30 days, a guest bag joins the account's, the limits, and Medusa's own
  order number. Each one changes with a setting.
- **Aligned by `/speckit-analyze`** (Adel, 20 Dec 2026): checkout lists all 27 governorates; one
  without a fee shows WhatsApp (FR-009, FR-011, US3 scenario 2, research R5).
- **Adel's outside account**: Resend (account and key) before phase 2 runs on staging (research
  R9).
- **Open, from samples in their phases**: every new page, panel and email, and the admin-or-code
  answer for every new text.
