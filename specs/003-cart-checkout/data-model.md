# Data model: Cart and checkout (feature 003)

Phase 1 of `/speckit-plan`, 2026-12-20.

**Status: approved by Adel on 20 Dec 2026** (https://claude.ai/artifact/KBY4hwuKtUs5ihDfhHb7bp):
the recommended option in each decision (D17 A, D18 A, D19 A, D20 A, D21 A, D22 A, D23 A, D24 and
D25 as proposed). The other options stay below for the record. Any change goes back to Adel first
(constitution, Data Model Decisions). With his approval he asked for free-delivery offers ("free
delivery if the order exceeds a certain amount, or certain conditions"); he picked their conditions
the same day (spec, Clarifications) and approved their storage, D26 A, the same day, with the
offer's name kept beside its conditions (D26a A). The numbering continues 001's D1–D6 and 002's
D7–D16, so every decision has one name.

Feature 003 adds **three small custom modules**: `cancel_request` (D20), `wishlist` (D22) and
`newsletter` (D23). It also adds a few extra fields on Medusa's own models (D17, D21, D24, D25).
Everything else is Medusa 2.23.2's cart, order, payment, fulfillment, promotion, customer and auth
models, used as they are (facts in `research.md`).

## Already decided

| What | Where it is stored | Decided |
|---|---|---|
| Delivery zones | 001's fulfillment set "Egypt delivery" with 27 service zones; `metadata` = `{ iso_code, name_ar }`; geo zone `province_code` = the ISO code in lower case (`eg-gz`) | Adel, 5 Dec 2026 (001 D4) |
| Reviews | 002's `review` module, link review → product and review → order (one review per product per order) | Adel, 15 Dec 2026 (002 D15) |
| One fee per governorate | One amount for every order, whatever it holds | Adel, 15 Dec 2026 (`docs/decisions.md`, Delivery) |
| Real orders | A Medusa order from the moment it is placed, not a draft order | Adel, 13 Dec 2026 (`docs/decisions.md`, Orders and money 8) |
| Coupon codes and sale prices | A code works on the bag's prices, sale prices included | Adel, 20 Dec 2026 (spec, Clarifications) |
| Free-delivery offers | Conditions, each optional: minimum order, governorates, dates, code, categories or collections; with categories, every piece in the bag must be from them | Adel, 20 Dec 2026 (spec, Clarifications; `docs/decisions.md`, Delivery) |

## Medusa's own models used as they are

| Spec entity | Medusa model | Notes |
|---|---|---|
| Bag | `Cart`: region Egypt, sales channel "Casamia web", `email`, `customer_id` when signed in, `shipping_address`, promotions, shipping method, payment collection | Its id lives in the storefront's httpOnly cookie for 30 days (research R2) |
| Bag line | `LineItem`: `variant_id`, `quantity` (1–99), `unit_price`, `is_custom_price` (custom sizes), `metadata` (D25) | Added only through our route (R3) |
| Order | `Order`: `display_id` (the order number), `email`, `customer_id`, `shipping_address`, items, adjustments (the coupon), shipping method (the fee), tax lines (the exact VAT), payment collection, fulfillments, `status`, `metadata` (D21, D25) | Made by Medusa's `completeCartWorkflow` |
| Order line | `OrderLineItem`: copied from the bag line, with its `metadata` and price | Prices frozen at placing |
| Delivery address | `Address` on the cart and the order, and `CustomerAddress` on the account (D17) | |
| Delivery fee | One `ShippingOption` per governorate's service zone, flat price in EGP including VAT (D18) | |
| Payment | `PaymentCollection` with a session of the manual provider `pp_system_default`: authorized when placed ("to pay on delivery"), captured when the team records the cash ("paid") | Payments before delivery: feature 004 |
| Delivery | `Fulfillment` made by "Mark delivered", then marked delivered | |
| Stock | Medusa's reservations: made when the order is placed, released by a cancel | 002's "Ready to ship" counts what is left |
| Coupon code | `Promotion` (+ one `Campaign` for its end date) (D19) | |
| Free-delivery offer | `Promotion` on the delivery (+ one `Campaign` for its dates) (D26) | |
| Customer account | `Customer` (`has_account: true`), `CustomerAddress`, `AuthIdentity` with a `ProviderIdentity` of provider `email-link` (D25) | No password |
| Guest buyer | `Customer` (`has_account: false`), made by Medusa at checkout | Their orders show in the account of the same email (R10) |

## Decisions (approved by Adel, 20 Dec 2026)

### D17. The delivery address's fields

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Medusa's address fields: `first_name` = full name (`last_name` empty), `phone` = the one mobile in E.164, `province` = the governorate's code (`eg-gz`), `city` = city or area, `address_1` = street, `country_code` = `eg`. Building, floor, apartment and landmark go in `metadata` = `{ building, floor, apartment, landmark }` (each text, up to 100 characters; floor, apartment and landmark may be empty). The "Casamia order" panel shows every part | Every part kept on its own; the same shape on the cart, the order and the account's saved addresses | Medusa's own address card shows street, city and governorate only; the rest is in our panel |
| B | The same, but building, floor and apartment written together into `address_2` ("Building 5, floor 3, apt 7") and only the landmark in `metadata` | Medusa's own card shows more | The parts cannot be read back on their own (to fill in checkout, or for a courier later) |

### D18. Delivery fees

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Medusa's shipping options: one flat-rate option per governorate's zone ("Delivery, Giza"), price in EGP including VAT, manual provider, default shipping profile. No option, or one turned off in the store (its `enabled_in_store` rule; how an emptied fee is saved, so orders placed with it can still be delivered), means no fee (not orderable online). A "Delivery fees" page lists the 27 governorates with one amount box each and saves them all at once | Medusa chooses the fee by the address, taxes it and copies it onto the order; nothing new to store | 27 shipping options to keep in step, which the page does |
| B | Our own table `delivery_fee` (`province_code`, `amount`) and one shipping option whose price is worked out from it by code | One row per governorate | A pricing provider of our own; the fee lives outside Medusa's screens |

### D19. Coupon codes

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Medusa promotions, written by our "Codes and offers" page: `code` (upper case, letters and digits, 3–20), type standard, `application_method` { target items, allocation across, `type` percentage (1–100) or fixed (whole pounds) }, `is_tax_inclusive: true`, `limit` = number of uses (empty = no limit; Medusa counts `used`), `metadata.min_order` = minimum order in whole pounds (empty = none), and a campaign of the same name whose `ends_at` is the end of the chosen day, Egypt time (empty = no end). The page lists each code with its uses so far, and can change, end (end date today) or delete it | The discount is in Medusa's cart, totals, VAT and order, and the admin's order page shows it | Each code with an end date has its own campaign, which the page makes and removes |
| B | Medusa's own Promotions screens as they are, plus a "Minimum order" panel on a promotion's page | Nothing to build for creating codes | Its forms offer choices that break our rules (buy X get Y, free delivery, prices without VAT); more to learn |

### D20. Cancellation requests

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `cancel_request`, table `cancel_request`: `id` (prefix `creq`), `reason` (text up to 1,000 characters, may be empty), `status` (`waiting` \| `accepted` \| `declined`, starts `waiting`), `answered_at` (date, empty until answered), timestamps (`created_at` is the request's date). Link cancel_request → order (an order may have several over time; at most one waiting). Removed with its order | Each request and the team's answer kept; easy to list the waiting ones | One small module and migration |
| B | The order's `metadata.cancel_request` = `{ reason, status, requested_at, answered_at }` | No migration | Only the last request is kept; untyped |

### D21. The order page's private key

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | `Order.metadata.page_key_hash`: the SHA-256 of a random 32-byte key, made when the order is placed. The page's address carries the order id and the raw key. Medusa's public `GET /store/orders/:id` is closed (research R8) | Nothing new to store; the raw key is never stored | A key cannot be shown again; a lost email is answered by signing in, or by the team on WhatsApp |
| B | Table `order_page_key` (`key_hash` unique, link to order), and the address carries the key only | The address does not show the order id | A module for one field |

### D22. Wishlist

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `wishlist`, table `wishlist_item`: `id` (prefix `wish`), timestamps. Links: wishlist_item → customer, wishlist_item → product. One item per customer and product (checked when saving). Deleting the product or the customer deletes its items | Each saved piece its own row; two devices saving at once lose nothing | One small module and migration |
| B | `Customer.metadata.wishlist` = a list of product ids | No migration | Two saves at once can overwrite each other; deleted products stay in the list until read |

### D23. Newsletter sign-ups

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `newsletter`, table `newsletter_signup`: `id` (prefix `nl`), `email` (text, lower case, unique), `locale` (`en` \| `ar`), `unsubscribe_key_hash` (SHA-256 of the key in the welcome email), `unsubscribed_at` (date, empty while subscribed), timestamps (`created_at` is the date shown). Signing up again after unsubscribing clears `unsubscribed_at` and sends a new welcome | The list is apart from buyers; one row per address | One small module and migration |
| B | Medusa customers without an account (`has_account: false`) with `metadata.newsletter` = `{ locale, unsubscribed_at }` | No migration | Sign-ups mixed with buyers in the Customers list; a buyer and a sign-up with one email clash |

### D24. The team's email address

One proposal; tell me if anything is missing. `Store.metadata.orders_email` (one address, checked
as an email), set on a "Casamia settings" panel on the Store page, beside 001's `seeded_at` and
002's `fabric_option_id`. Empty means the owner's account email (`ADMIN_EMAIL`).

### D25. Extra fields on Medusa's own records

One proposal; tell me if anything is missing.

| Record | Field | What it holds |
|---|---|---|
| Bag line and order line | `metadata.custom_size` | `{ length_cm, width_cm, height_cm, rule_id }` (numbers in cm as chosen; `height_cm` empty for a mattress). Only on custom size lines |
| Bag line | `metadata.price_when_added` | The unit price when the piece was added, in pounds (for "the price has changed", FR-007) |
| Bag line and order line | `metadata.added_at` | When the piece went into the bag (ISO time), so the order lists its pieces in that order (D28) |
| Order | `metadata.locale` | `en` \| `ar`: the language of the checkout, for its emails (FR-027) |
| Promotion | `metadata.min_order` | The minimum order in whole pounds (D19) |
| Promotion (offer) | `metadata.offer` | The free-delivery offer's name and conditions (D26, D26a) |
| Bag | `metadata.code` | The shopper's one code (D27) |
| Provider identity `email-link` | `provider_metadata` | `{ key_hash, expires_at }` of the last sign-in link; cleared when used (research R10) |

### D26. Free-delivery offers (approved by Adel, 20 Dec 2026: A)

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Medusa promotions, made on the same back-office page as coupon codes ("Codes and offers"): `application_method` { target shipping methods (the delivery), type percentage, value 100 }, `is_tax_inclusive: true`; a campaign for its start and end dates (Egypt time; empty = from now, no end); `metadata.offer` = `{ name, min_order, province_codes, category_ids, collection_ids }` (`name` for the team, 1–60 characters, D26a; each condition empty = any). The code is the owner's when he gives one; otherwise an internal code (`OFFER-` and a number) that no shopper types: the bag check applies it when every condition holds and removes it when one stops. Medusa then waives the fee, works out the VAT without it and keeps the offer on the order | One page and one kind of record for codes and offers; the order shows the waived fee in Medusa's own screens; uses are counted | The conditions live in `metadata`, checked by our bag check, not by Medusa |
| B | Module `delivery_offer`, table `delivery_offer` (`id` prefix `doff`, `name`, `code` unique or empty, `min_order`, `starts_at`, `ends_at`, timestamps) with links to governorate zones, categories and collections; the fee set to 0 by a delivery pricing provider of ours | Typed columns and links | The waived fee is not kept as a discount on the order; a pricing provider of our own; offers apart from codes |

### D26a. An offer's name (approved by Adel, 20 Dec 2026: A)

Medusa's promotion has no name field; its campaign has one
(https://claude.ai/artifact/KBY4hwuKtUs5ihDfhHb7bp).

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | `Promotion.metadata.offer.name`, beside the offer's conditions (text, 1–60 characters) | One place for everything about the offer; an offer without dates needs no campaign | Medusa's own Promotions screens don't show the name (our page does) |
| B | The name of a Medusa campaign made for every offer, with or without dates | The name also shows in Medusa's Campaigns screen | A campaign for every offer, even one with no dates |

### D27. The shopper's code on the bag (approved by Adel, 23 Dec 2026: A)

Found while building PR 4: Medusa keeps a code on a bag only while it takes money off, and drops it
silently whenever it recomputes the bag (a quantity, the address)
(https://claude.ai/artifact/MRTTGSKe57CsjwuV4aQ4Ct).

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | `Cart.metadata.code`: the one code the shopper applied, a coupon's or an offer's, upper case; null once removed or taken off. The bag check reads it, keeps an offer's code until its conditions hold, and says why a code was taken off. Removing the code, or applying another, changes it. The order doesn't keep it: Medusa copies the bag's metadata onto the order, so placing takes `code` off again while it sets the order's own (D21, D25); the order keeps the code's discount, or the offer and the fee it waived | An offer's code works as the contract says; every code taken off says why | One more field on Medusa's bag |
| B | Nothing new kept: an offer's code is refused until its conditions hold | No new field | The shopper applies the offer's code again at checkout; a code Medusa drops goes with no message |

### D28. The order of an order's pieces (approved by Adel, 23 Dec 2026: A)

Found by the code review of PR 4: Medusa makes all of an order's lines at the same moment and reads
them in no set order, so the order page, the emails and the back office could list the pieces in
any order (https://claude.ai/artifact/LtR6tecN18x8QXAzQBKjED).

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | `LineItem.metadata.added_at`: when the piece went into the bag (ISO time), set when the line is added and kept when it is raised; Medusa copies it onto the order's line. The order lists its lines by it; a line from before goes by its own moment, then its id | The order reads as the bag did | One more field on Medusa's bag line |
| B | By the piece's name, A to Z | No new field | Not the order the shopper chose the pieces in |

## Validation rules (from the spec)

- Quantities are whole numbers from 1 to 99; 0 removes the line (FR-004).
- A custom size line's measurements are within its rule's limits when added and when checked
  (002 `contracts/pricing.md`).
- Contact: full name 2–100 characters; one mobile valid under the booking drawer's rules, kept in
  E.164 (FR-010); email with "@" and a dot after it, up to 254 characters.
- Address: governorate one of the 27 codes; city or area, street and building required (1–100
  characters each); floor, apartment and landmark optional (up to 100 characters each).
- Delivery fees: whole pounds from 0 to 100,000, or empty.
- Coupon codes: unique; percentage 1–100, or a fixed amount in whole pounds of at least 1; uses at
  least 1 or empty; minimum order in whole pounds or empty.
- One coupon per bag and per order; an offer with a code counts as it (FR-048).
- Free-delivery offers: a name of 1–60 characters (D26a); minimum order in whole pounds or empty; governorates among the 27 codes;
  start on or before end; categories and collections that exist (a deleted one is dropped from the
  offer); an owner's code unique among codes and offers.
- Review from an order: `display_name` 1–60 characters, `body` 10–2,000 characters, the order
  delivered, the product in the order, not yet reviewed from it (FR-042).
- Cancellation request: reason up to 1,000 characters; the order neither delivered nor cancelled;
  no other request waiting.
- Newsletter: one row per email (case ignored).

## State transitions

- **Bag line**: `in bag` → `price changed` (shown until checkout) | `unavailable` (`sold_out`,
  `hidden`, `size_not_allowed`: blocks checkout until removed) → `removed`.
- **Order**: `placed` → `delivered` | `cancelled`. A cancelled order stays in the list.
- **Order payment**: `to pay on delivery` (authorized) → `paid` (the team records the cash). A
  cancel voids an authorized payment.
- **Cancellation request**: `waiting` → `accepted` (the order is cancelled) | `declined`. A new
  request may follow a declined one while the order is not delivered.
- **Coupon code**: `active` → `ended` (its end date passed, or the owner ended it) | `used up`
  (`used` reached `limit`) | deleted. An applied code that stops being valid leaves the bag at the
  next check, with a message.
- **Free-delivery offer**: `scheduled` (before its start) → `active` → `ended` (after its end, or
  ended by the owner) | deleted. On a bag it is applied or removed at every bag check, as its
  conditions hold or stop (FR-047).
- **Sign-in link**: `sent` → `used` | `expired` (after 30 minutes). Asking again replaces the
  last link.
- **Newsletter sign-up**: `subscribed` → `unsubscribed` → `subscribed` again.
- **Review** (002): now created as `waiting` from a delivered order; the rest as 002.
