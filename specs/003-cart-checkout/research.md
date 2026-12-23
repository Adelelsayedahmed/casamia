# Research: Cart and checkout (feature 003)

Phase 0 of `/speckit-plan`, 2026-12-20. Each item gives the decision, why, and what else was
weighed. Facts about Medusa were read from the installed 2.23.2 packages (`node_modules`), not from
memory. Data structures are as Adel approved them in `data-model.md` (D17–D26, 20 Dec 2026); any
change goes back to him (constitution, Data Model Decisions). Looks are picked by Adel from samples
in each phase (FR-044); nothing here settles a look.

## R1. Stay on Medusa 2.23.2

- **Decision**: build 003 on 2.23.2, as 001 and 002 did. Upgrades go in their own PR, never
  inside a feature phase.
- **Rationale**: one change at a time keeps test failures readable.

## R2. The bag is Medusa's cart, reached through the storefront's server

- **Decision**:
  - The bag is a Medusa `Cart` in the Egypt region and the Casamia sales channel.
  - The browser never sees the cart id or the backend's address. The storefront keeps the cart id
    in an httpOnly cookie `casamia_bag` (30 days, `SameSite=Lax`, `Secure` on https), renewed on
    every change (FR-006).
  - Every bag action goes through a storefront route handler under `/api/bag/…`, which calls the
    backend on the server. This is the pattern `/api/custom-size-prices` already uses.
  - Catalogue pages stay static. The header's "Bag (n)" is a small client part that reads a
    second, readable cookie `casamia_bag_n` (the count only), which the route handlers write after
    every change (FR-005).
  - The bag, checkout, confirmation, order, account and sign-in pages are drawn on each visit,
    with `noindex` and `Cache-Control: private, no-store`, and are left out of the sitemaps
    (FR-045).
- **Rationale**: product and category pages keep their speed (SC-006 of 002) because nothing on
  them reads the shopper's cookie on the server. Prices still come only from the backend.
- **Alternatives**:
  - Server Actions instead of route handlers: they would work as well, but route handlers are
    already the storefront's pattern and are tested the same way.
  - The Medusa SDK in the browser: the cart id would be readable by scripts, and a second way to
    the backend would need CORS.
  - Reading the cart on the server in the header: every page would become dynamic.

## R3. Adding pieces: one backend route for every add

- **Decision**: a custom route, `POST /store/carts/:id/bag-lines`, is the only way to add a
  piece. Medusa's own `POST /store/carts/:id/line-items` answers 404 (`src/api/middlewares.ts`).
  - **Standard choice**: added with Medusa's `addToCartWorkflow`. The price is Medusa's calculated
    price: VAT included, and the sale price while a sale runs (FR-002).
  - **Custom size**: the backend works out the price with the 002 custom size price workflow
    (`contracts/pricing.md` of 002). It adds the line with that `unit_price`, which Medusa marks
    `is_custom_price`, plus `metadata.custom_size`. The browser sends only the measurements, never
    a price.
  - **Merging**: the route merges lines itself. When a line has the same variant and the same
    custom size (or neither has one), its quantity goes up. This is done in the route because
    Medusa merges only on identical metadata, and `price_when_added` differs (FR-003).
  - **Price when added**: every new line keeps `metadata.price_when_added` for the "price has
    changed" notice (FR-007).
  - **Quantities**: whole numbers from 1 to 99, checked in the backend on add and on Medusa's
    update-quantity route (middleware). A quantity of 0 removes the line (FR-004).
- **Rationale**:
  - One path means one place to check prices, quantities and sizes.
  - Medusa's add route cannot set a price, but it accepts metadata. Through it, a line could carry
    a made-up `custom_size` at the standard price, so it is closed.
- **Fact (2.23.2)**:
  - `find-matching-line-item.js` merges a custom-price line only with one that has the same
    `unit_price` and the same metadata.
  - `get-variants-and-items-with-prices.js` keeps `is_custom_price` lines' prices when a cart is
    refreshed.
  - So custom prices are re-checked by the bag check (R4), not by Medusa.

## R4. The bag check: today's prices, availability and the total

- **Decision**: a custom route, `POST /store/carts/:id/check`, runs whenever the bag or checkout
  opens, and again before an order is placed. It:
  1. gives each line still shown Medusa's calculated price of today: sales started or ended,
     prices the owner changed. Medusa's own full refresh (`refreshCartItemsWorkflow` with
     `force_refresh`) refuses the whole bag once one product is unpublished, so the check works
     the prices out for the lines still shown, saves them, then runs `refreshCartItemsWorkflow`
     without it for what depends on them (found in phase 1);
  2. prices every custom size line again from its rule. If the rule is gone, or the measurements
     are now outside its limits, the line is marked `size_not_allowed`;
  3. marks a line `hidden` when its product is no longer published or no longer in the channel,
     and `sold_out` when its variant has no stock and does not allow backorder;
  4. applies or removes free-delivery offers as their conditions hold or stop (R19);
  5. answers with the cart, the totals and these marks on each line:
     - `price_changed`, when the unit price differs from `price_when_added`;
     - `unavailable` (`sold_out` | `hidden` | `size_not_allowed`);
     - the lead time of a line that will be made to order (no stock left, or stock not tracked), so
       the bag says when it can be ready (spec edge cases). It is 002's `product_detail`
       `lead_time_weeks`, read, never stored on the line.
- Placing an order (R7) runs the same check and compares the new total with the
  `expected_total` the page showed. If they differ, the order is not placed and the answer is 409
  with the new cart (FR-014). A line marked unavailable blocks placing (FR-008).
- **Rationale**: Medusa refreshes standard prices on every change, but it does not know custom
  sizes, publishing or our rules. One check, used in three places, keeps the bag, checkout and
  order equal (SC-002).

## R5. Delivery fees are Medusa shipping options, one per governorate

- **Decision** (D18 A):
  - Each governorate's service zone, seeded in 001, gets one flat-rate shipping option: manual
    provider, default shipping profile, price in EGP including VAT.
  - A governorate without an option has no fee and cannot be ordered online (FR-011).
  - The owner types the fees on one back-office page, "Delivery fees": 27 rows (English and
    Arabic name) with one amount box each. An empty box means no fee; 0 means Free. Save creates
    or changes the options, and turns an emptied one off in the store (its `enabled_in_store`
    rule) rather than deleting it: Medusa's fulfillment of an order placed with it needs it (PR 3
    review, finding 1). A fee typed again turns the same option back on (FR-019, SC-007).
  - Checkout writes the chosen governorate on the cart's shipping address (`province` = the zone's
    code, e.g. `eg-gz`), lists the options for the cart, and sets the single one. Medusa adds it
    to the total and works out its VAT. Built in phase 2: the bag check sets it (adds, changes or
    removes the delivery), so the bag, checkout and placing agree; it runs under the bag's lock,
    the key Medusa's own cart changes take, as two checks at once would each add the fee.
    Saving the "Delivery fees" page changes a price through Medusa's `setShippingOptionsPricesStep`
    alone, which finds each option by its id: `updateShippingOptionsWorkflow` pairs the new prices
    with the options by their place in a list the database answers in its own order, and two fees
    changed at once swapped (found by quickstart Phase 2, step 1).
- **The governorate list**: checkout lists all 27 governorates, so shoppers always find their own.
  Picking one without a fee shows the message and WhatsApp (US3 scenario 2, FR-011). When no
  governorate has a fee, checkout says online orders are not open yet (edge cases).
  - FR-009 and the Assumptions were aligned with this by `/speckit-analyze` (20 Dec 2026).
- **Rationale**: Medusa's shipping options are where fees belong. It chooses them by the address,
  taxes them and copies the fee onto the order. The single page keeps the owner off 27 forms.
- **Alternatives**: our own fee table, with one shipping option priced by code (D18 B); typing the
  27 options in Medusa's "Locations & Shipping" screens (one form per governorate).

## R6. The checkout's contact and address

- **Decision**:
  - The address uses Medusa's own address fields, with building, floor, apartment and landmark in
    its metadata (D17 A).
  - The one mobile (FR-009, FR-010) is checked in the browser with the booking drawer's rules, and
    again in the backend.
  - **Phone check package**: the pure checks move to a small shared package, `packages/phone`.
    It holds the Egyptian pattern, E.164 length and country lengths from `libphonenumber-js`
    1.13.18 (already pinned in the storefront). The storefront's `src/lib/phone.ts` and
    `digits.ts`, with their tests, move there, and the backend uses the same code.
  - The mobile is stored in E.164 (`+201012345678`).
- **Rationale**: one rule for the booking drawer, checkout and the backend. The constitution wants
  the backend to own every rule.

## R7. Placing a cash-on-delivery order

- **Decision**:
  - The seed links Medusa's built-in manual payment provider (`pp_system_default`) to the Egypt
    region.
  - A custom route, `POST /store/carts/:id/place` (`expected_total`, `locale`), does the
    following:
    1. runs the bag check (R4) and compares totals;
    2. makes sure the cart has a payment session with that provider;
    3. runs Medusa's `completeCartWorkflow`;
    4. writes the order's `metadata.locale` and its page key (R8);
    5. answers with the order number and the order page's link.
- **One order only**: `completeCartWorkflow` locks the cart and, for a cart already completed,
  returns the order it made (`complete-cart.js`, "idempotent"). Pressing twice, or sending again
  after a dropped connection, gives the same order (FR-015, SC-004). The page also disables the
  button while waiting. At most 10 orders an hour are placed from one address (IP), counted in
  the cache module.
- **Status mapping**: the order is a real Medusa order from the moment it is placed (FR-016).
  - Placed: not cancelled and not delivered.
  - Delivered: its delivery is marked delivered.
  - Cancelled: Medusa's cancel.
- **Payment and stock**: the payment is "to pay on delivery" (authorized, not captured) until the
  team records the cash. Stock is reserved when the order is placed, so ready-to-ship counts go
  down, and is released by a cancel (FR-018). These are Medusa's own reservations.
- **Found while building phase 2** (Medusa's own records, no new fields):
  - Medusa completes a cart only when each tracked piece has a shipping profile that matches the
    delivery option. A hook on product creation (`src/workflows/hooks/product-defaults.ts`) gives
    every new product the default shipping profile, and a seed step gives it to the products made
    before.
  - Medusa reserves a tracked piece only where it has a stock record. A made-to-order piece whose
    stock was never typed has none (every new choice is tracked and orderable without stock,
    002's `variant-defaults.ts`). Placing first gives such a piece an empty record (none in stock)
    at the bag's stock location, and the order then reserves it as a backorder.
  - The client's address for the limit is the first one in `X-Forwarded-For`, which the
    storefront's handler passes on from the proxy; without it, the request's own address.
- **Payments before delivery**: payments at the showroom and part payments are decided with
  feature 004 (Clarifications). Nothing here records them.

## R8. The order's private page

- **Decision** (D21 A):
  - When an order is placed, the backend makes its key: HMAC-SHA256 of `casamia-order-page:<order
    id>` under the server's `COOKIE_SECRET`, base64url (43 characters). Built in phase 2: the key
    is the same each time it is made, so placing sent again answers the same key (FR-015)
    without keeping the raw key anywhere; changing `COOKIE_SECRET` would change every link.
  - It keeps only the key's SHA-256 in `order.metadata.page_key_hash`. The raw key goes only into
    the confirmation page's answer and the emails.
  - The page's address is `/{locale}/orders/{order id}/{key}`. A wrong id or key gives the same
    "not found" page, with nothing that tells whether the order exists (FR-024, SC-009).
  - Signed-in customers open their orders at `/{locale}/account/orders/{order id}`, which checks
    their session instead of a key. Both addresses use the same page parts.
- **Medusa's public order route**: in 2.23.2, `GET /store/orders/:id` answers anyone who knows an
  order's id (`api/store/orders/middlewares.js`: no `authenticate` on it). The page's address
  holds the id, so this route answers 404 (`src/api/middlewares.ts`); the storefront never uses
  it.
- **Alternatives**: a table that finds the order by its key (D21 B); the order id alone as the
  link (it would leak through Medusa's route, and could not be revoked).

## R9. Emails: Resend through SMTP, React Email templates, sent by the worker

- **Decision**:
  - **Provider**: a small notification provider module, `src/modules/smtp-email`, sends through
    SMTP with `nodemailer` (10.6.8, pinned when added).
  - **Where it sends**:
    - staging and production: Resend's SMTP (`smtp.resend.com`, port 587). Resend is in the stack
      (`docs/decisions.md`, Stack).
    - local development, CI and the deploy tests: Mailpit, a mail catcher in a container.
  - **Templates**: React components rendered to HTML and plain text by `@react-email/render`
    2.3.2, in `src/emails/`, one per message, with `react` and `react-dom` 19.3.1. Both languages,
    `dir="rtl"` in Arabic, prices "EGP 68,000" / "68,000 ج.م". Built in phase 2:
    `@react-email/components` was dropped (its maintainers deprecated it); plain elements with
    inline styles do the same. The texts live in `src/emails/messages/{en,ar,team}.json`, in
    ICU format, read with `intl-messageformat` 12.2.1, an ES module the CommonJS backend loads with
    a dynamic `import()`.
  - **Sending**: subscribers in the worker send on `order.placed`, `order.canceled`,
    `delivery.created` and on our own events (`casamia.cancel_request.*`, `casamia.sign_in_link`,
    `casamia.newsletter.signed_up`).
  - **No duplicates**: each notification has an `idempotency_key` (`<event>:<id>`).
  - **Retries**: a scheduled job, every 10 minutes, sends again the notifications whose status is
    `failure`, for up to 24 hours (FR-028, SC-005).
  - **Never blocks an order**: a failed email never stops or undoes an order; the subscriber runs
    after the order exists.
  - **Settings**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`. Without them
    the backend uses Medusa's local provider, which writes emails to the log, so a developer
    needs nothing.
- **Rationale**:
  - SMTP lets every test read real emails from Mailpit's API. Playwright clicks the sign-in link
    and checks the confirmation email, which Resend's HTTP API could not offer.
  - The same code talks to Resend, SES or any other SMTP server (constitution VI).
- **Adel's outside account**: a Resend account and its key, before phase 2 runs on staging. Until
  the domain is bought and verified, Resend delivers only to the account's own address, which is
  enough for staging.
- **Alternatives**:
  - The `resend` SDK (6.50.0) over HTTP: nothing to read in tests without mocking the sender.
  - `@medusajs/notification-sendgrid`: SendGrid is not in the stack.

## R10. Signing in with an email link

- **Decision**:
  - **Requesting a link**: a custom route, `POST /store/sign-in-links` (`email`, `locale`,
    `next`), finds or makes the customer's auth identity with provider `email-link`
    (`entity_id` = the email in lower case). It keeps a new random key's SHA-256 and its expiry
    (30 minutes) in that provider identity's `provider_metadata`, then emails the link.
  - **Same answer every time**: the route answers the same whether the email is known or not.
  - **Limits**: 5 links per email per hour and 20 per address (IP) per hour, counted in the cache
    module (Redis on servers).
  - **Signing in**: a small auth provider, `src/modules/email-link-auth`, registered as
    `email-link`, checks the key in `authenticate` (`email` + `key`). It needs the same hash, an
    expiry still ahead, and the key not yet used: the hash is cleared on use, so a key works once
    (FR-033). Medusa's own `POST /auth/customer/email-link` then gives the token, so refresh and
    sign-out stay Medusa's.
  - **First sign-in**: the storefront makes the customer with Medusa's standard registration step
    (`POST /store/customers` with the first token), then refreshes the token.
  - **Session**: customers stay signed in for 30 days. Medusa's default token life is 1 day
    (`framework/dist/config/config.js`), so `jwtExpiresIn` is set to `30d`. The token is kept in
    an httpOnly cookie `casamia_session` for 30 days. The admin keeps its own session cookie.
  - **Guest orders**: they appear in the history by email. The history lists the orders of the
    account and every order placed with the same email, which the link has proved (FR-034).
  - **WhatsApp codes later**: a second provider, added when the Meta account is ready. Existing
    accounts keep working (Clarifications).
- **Fact (2.23.2)**:
  - The auth module has no passwordless sign-in.
  - Its "verification" feature (`/auth/verification/*`) confirms an email for someone already
    signed in, so it cannot sign anyone in.
  - Module providers cannot send emails themselves; the request route, which can, sends the link.
- **Alternatives**: our own sign-in link table (D-none: the provider identity's metadata is
  enough); signing tokens ourselves outside Medusa's auth routes (more security code of our own).

## R11. The bag on several devices

- **Decision**:
  - A signed-in customer's bag is their newest open cart (`customer_id`, not completed). A custom
    route, `GET /store/customers/me/bag`, returns it, and the storefront's cookie follows it on
    each device (US6 scenario 6).
  - **Signing in with a bag on the device**:
    - if the account has no open bag, the device's bag moves to the account (Medusa's
      `transferCartCustomerWorkflow`);
    - if it has one, the device's lines are added to it (the same choice adds its quantities, up
      to 99), and the device's bag is dropped.
- **Rationale**: nothing a shopper chose is lost by signing in. This answers the small open point
  from `/speckit-clarify`.

## R12. Coupon codes: Medusa promotions, rounded to the pound

- **Decision** (D19 A):
  - **Storage**: each code is a Medusa `Promotion`: type standard, target items, allocation
    across, `is_tax_inclusive: true`, value a percentage or EGP. The use limit is `limit`, and
    Medusa counts `used` on placed orders (FR-032). The end date is the `ends_at` of a campaign
    made for that code, at the end of the day, Egypt time. The minimum order is
    `metadata.min_order`.
  - **Back office**: the owner works on a "Codes and offers" page of ours, which writes all of
    this, and the free-delivery offers (R19).
    Medusa's own Promotions screens stay available, but the guide points to ours.
  - **Applying a code**: a custom route, `POST /store/carts/:id/coupon` (and `DELETE`), applies
    one code, replacing any other (FR-030). Before applying, it checks why a code cannot be used:
    `unknown`, `ended`, `used_up` or `below_minimum` (FR-031). Medusa's own
    `/store/carts/:id/promotions` answers 404.
  - **Sale prices**: the code works on the bag's prices, sale prices included (Clarifications).
    Medusa applies promotions to the calculated price, which is the sale price while a sale runs.
  - **Rounding** (`contracts/pricing.md`): Medusa does not round promotion amounts.
    `promotion/dist/utils/compute-actions/line-items.js` gives 4,079.2 for 10% of 40,792. So a
    step rounds the code's amounts to whole pounds: the total is rounded to the nearest pound, and
    the lines are shared so they add up to it. The step runs:
    - in `refreshCartItemsWorkflow`'s `beforeRefreshingPaymentCollection` hook, which follows
      every promotion refresh on add, quantity, address and delivery changes;
    - in our coupon route.
    The bag check (R4) checks again before an order is placed, so a cart never reaches an order
    with piasters in a discount.
  - **Never more than the pieces, never delivery**: target items only, and allocation across
    never takes more than the items cost.
- **Fact (2.23.2)**: promotions have `limit` and `used` but no end date or minimum of their own.
  Campaigns carry `starts_at` and `ends_at`, and the rule attributes offer no minimum order
  (`api/admin/promotions/utils/rule-attributes-map.js`).
- **Alternatives**:
  - Medusa's own Promotions screens with a "Minimum order" panel (D19 B). They are built, but
    full of choices that break our rules: buy X get Y, free shipping, prices without VAT.
  - Our own coupon table without promotions: the discount would not be in Medusa's totals, VAT or
    order.

## R13. Accounts, addresses and the wishlist

- **Decision**:
  - **Pages**: `/account` (orders, newest first), `/account/orders/{id}`, `/account/addresses`,
    `/account/wishlist`, `/account/sign-in`.
  - **Addresses**: Medusa's `CustomerAddress`, with the same fields and metadata as the order
    address (D17). The default is `is_default_shipping`. Checkout fills in the contact and the
    default address, and "Save for next time" adds a new one (FR-035).
  - **Wishlist**: our own module (D22). A guest who presses save goes to sign in with
    `next = the product page` and `save = the product id`, and the piece is saved when they come
    back (FR-036).
  - **The header's "Account"**: leads to sign-in, or to the account. It is a client part reading a
    readable cookie, `casamia_signed_in` (a yes/no only), so pages stay static (FR-037).

## R14. Newsletter

- **Decision** (D23 A):
  - **Signing up**: our own module. `POST /store/newsletter` (`email`, `locale`) saves a new email
    once. Signing up again gives the same answer and keeps one entry. A new sign-up gets the
    welcome email, in its language.
  - **Unsubscribing**: the welcome email's link carries a random key, whose hash the sign-up keeps.
    `/newsletter/unsubscribe` takes the address off the list and confirms it (FR-039).
  - **The owner's list**: a "Newsletter" page lists address, language and date, with a CSV
    download (FR-040).
  - **Limit**: 10 sign-ups per IP per hour.

## R15. Cancellation requests and reviews from the order page

- **Decision**:
  - **Ask to cancel**: `POST /store/order-pages/{id}/{key}/cancel-request` (optional reason, up
    to 1,000 characters). It makes a waiting request (D20), at most one waiting at a time, for an
    order neither delivered nor cancelled.
    - The team sees the request on the order, in our "Casamia order" panel, with Accept and
      Decline. Accept runs Medusa's cancel; both answers email the customer (FR-023, FR-027).
    - The team is emailed about each request (FR-022).
  - **Write a review**: `POST /store/order-pages/{id}/{key}/reviews` (`product_id`,
    `display_name` up to 60 characters, `body` 10 to 2,000 characters, `locale`). It is allowed
    only when the order is delivered, the product is in it, and it has not been reviewed from this
    order. It saves a waiting review in the 002 module, linked to the product and the order
    (FR-041, FR-042). Signed-in customers' account pages use the same routes, under
    `/store/customers/me/orders/{id}/…`.

## R16. The team's back office for orders

- **Decision**:
  - **Medusa's own screens**: the Orders list and order page, used as they are (FR-020):
    - its status filters;
    - "Capture payment", which records the cash taken on delivery, so the order shows paid
      (FR-021);
    - "Cancel order".
  - **A "Casamia order" panel** on the order page, ours, shows:
    - the full Egyptian address with building, floor, apartment and landmark;
    - the language of the checkout;
    - each custom size line's measurements and rule;
    - the coupon and its amount;
    - "to collect on delivery";
    - a waiting cancellation request, with Accept and Decline;
    - "Mark delivered", which in one step creates the delivery and marks it delivered
      (`createOrderFulfillmentWorkflow` and `markOrderFulfillmentAsDeliveredWorkflow`). This
      replaces Medusa's three steps.
  - **The team's address**: kept in `Store.metadata.orders_email` (D24). It is set on a "Casamia
    settings" panel on the Store page, and new orders and cancellation requests are emailed there
    (FR-022).
  - **Who sees customer data**: only the owner's account exists until staff roles come in feature
    005, so customer data is seen only by the owner (constitution, Security).

## R17. Tests

- **Decision**: the 001 and 002 layers, plus:
  - **Money code at 100%** (`contracts/pricing.md`): totals, the VAT line, delivery fees, coupon
    amounts and their rounding, custom size lines in the bag. Every example in `pricing.md` is a
    test.
  - **Backend integration tests** for every new route: prices sent by the browser ignored
    (SC-003), placing twice (SC-004), a wrong order key (SC-009), quantities, sold out, hidden,
    sizes no longer allowed.
  - **Mailpit**:
    - runs as a service in CI's e2e job and in `deploy/tests`;
    - Playwright reads its API, to sign in with the emailed link and to check each email's
      language, amounts and link;
    - the integration tests read it the same way.
  - **Playwright**: the whole purchase in English and Arabic, at 375, 768, 1440 and 2560 px, with
    axe on every new page and open panel (SC-010). A keyboard-only purchase. SC-001 timed.
  - **The post-deploy check**: `/en/bag` and `/en/checkout` answer, and an empty bag says so.
- **Rationale**: constitution V; SMTP makes emails testable without mocking the sender (R9).

## R18. Defaults for the small open points of `/speckit-clarify`

| Point | Default in this plan | Where |
|---|---|---|
| How long a sign-in link works | 30 minutes, once | R10 |
| How long a customer stays signed in | 30 days | R10 |
| A guest's bag when they sign in | joins the account's bag | R11 |
| Limits against misuse | sign-in links 5 per email and 20 per IP an hour; newsletter 10 per IP an hour; placing an order 10 per IP an hour | R10, R14, R7 |
| The order number | Medusa's own number, shown as "Order 1042" / «طلب 1042» | R7 |

Any of them changes with one setting, if Adel wants another value.

## R19. Free-delivery offers

- **Decision** (D26 A, approved by Adel; conditions picked by him, spec Clarifications):
  - **Storage**: each offer is a Medusa promotion on the delivery: target shipping methods,
    100% off, VAT included. Its dates are a campaign's; its other conditions are in
    `metadata.offer` (its name, D26a, then minimum order, governorates, categories,
    collections).
  - **Codes**: an offer with the owner's code is applied through the `coupon` route like any code,
    and counts as the one code (FR-048). An offer without one gets an internal code that no
    shopper types. The bag keeps the shopper's one code itself (D27 `Cart.metadata.code`, Adel's
    pick A, 23 Dec 2026): Medusa keeps a promotion on a bag only while it takes money off, and
    drops codes silently when it refreshes the bag. So an offer's code stays applied until its
    conditions hold, and the check can say why a code was taken off even when Medusa dropped it
    first.
  - **Applying**: the bag check (R4) applies an offer when every condition holds and removes it
    when one stops (FR-047). That check runs after every bag change, when checkout opens and
    before placing:
    - the minimum counts the pieces after any coupon discount;
    - with categories or collections, every piece must be in one of them, and a category covers
      its sub-categories.
  - **What Medusa does**: it waives the fee as a 100% discount on the delivery, works out the VAT
    without it, and keeps the offer on the order. Checkout shows the fee crossed out and "Free".
  - **Several offers**: if several fit, one is applied (the fee is free either way).
  - **Back office**: offers are made on the same "Codes and offers" page as coupon codes
    (`contracts/admin-api.md`).
- **Rationale**: the conditions Adel picked are not Medusa promotion rules: governorates are a
  province, not a country; "every piece is from these categories" cannot be written as a rule;
  and the minimum is checked after the discount. So our check decides, and Medusa does the
  money, so the waived fee sits on the order like a discount.
- **Alternatives**:
  - Medusa's automatic promotions with its own rules: they cannot express these conditions.
  - Conditional prices on each governorate's shipping option (`item_total` rules): they cover only
    the amount, for one governorate at a time.
  - Our own offer table with a delivery pricing provider (D26 B): the waived fee would not be kept
    as a discount on the order.
