# Data model: Catalogue (feature 002)

Phase 1 of `/speckit-plan`, 2026-12-15.

**Status: approved by Adel on 15 Dec 2026** (https://claude.ai/artifact/KaApEdyFWoonwW7WFyY1VM): the recommended option in each
decision (D7 A, D8 A, D9 A, D10 A, D11 A, D12 A, D13 A, D14 A, D15 as proposed, D16 A). The other
options stay below for the record. Any change to this design goes back to Adel first
(constitution, Data Model Decisions). **Changed by Adel on 16 Dec 2026** (https://claude.ai/artifact/ABMusNweBoWPKKoGwSh2BD): sizes keep
fractions as typed (no rounding), and every new variant allows backorder. The numbering continues feature 001's D1–D6 so every
decision has one name.

Feature 002 adds **three small custom modules** (`product_detail` D7, `look` D14, `review` D15)
next to the approved `custom_size` module, and a few new links on the approved `category_media`
module. Everything else uses Medusa 2.23.2's own models (facts in `research.md`).

## Already decided

| What | Where it is stored | Decided |
|---|---|---|
| Custom size rules | Module `custom_size`, table `custom_size_rule` (`id` prefix `csrule`, `name`, `measure` area \| volume, `price_method` next_size_up \| straight_line, `width_min_cm`, `width_max_cm`, `length_min_cm`, `length_max_cm`, `height_min_cm`, `height_max_cm`, timestamps); link product → rule (many products to one rule); a rule in use cannot be deleted | Adel, 15 Dec 2026 (`docs/decisions.md`, Products) |
| Starting rules | Sofa (volume, straight line, length 130–320, width 75–120, height 65–100) and Mattress (area, next size up, each side 70–300), added once per database by the seed | same |
| Product types | Sub-categories (`ProductCategory` with a parent), added by the owner | Adel, 15 Dec 2026 (spec clarification) |
| Prices | Each variant (size × fabric × other options) has its own EGP price, whole pounds, VAT included | Adel, 15 Dec 2026 (spec clarification) |
| Sales | Each piece's own sale amount; homepage sale advertising stays in the content layer | Adel, 15 Dec 2026 (spec clarification) |
| Collection photo | `category_media` module (001 D2): its link to `ProductCollection` is switched on | Adel, 5 Dec 2026 |
| Collection order and visibility | `ProductCollection.metadata.rank` (number), `metadata.hidden` (boolean) | Adel, 5 Dec 2026 (001 D3) |
| Homepage section of a collection | `metadata.home_section`, picked from the list in the photo panel | Adel, 5 and 11 Dec 2026 (001 D3) |

## Medusa's own models used as they are

| Spec entity | Medusa model | Notes |
|---|---|---|
| Product | `Product`: `title` (name), `handle`, `material` (material line), `description`, `status` (`published` shows; `draft` and `proposed` hide), `thumbnail`, `metadata` | Name, material line and description are translated with the Translation Module, `ar-EG` (001 D1) |
| Product choice | `ProductVariant`: `title`, `length`, `width`, `height` (cm, fractions kept as typed), `weight` (kg), `manage_inventory: true`, `allow_backorder: true` (set on every new variant; the owner can untick it for a one-off piece; false, with `manage_inventory` true, on a product sold from stock, D7), prices | Each size × fabric is one variant with its own price |
| Options | `ProductOption` + `ProductOptionValue` (Size, Fabric, Firmness…) | Fabric is a shared option (D9) |
| Photos | `ProductImage` (`url`, `rank`, `metadata`), linked to variants where a photo belongs to a fabric | Alt text per D8 |
| Categories and sub-categories | `ProductCategory` (001 D5) | A product can be in several |
| Collection | `ProductCollection` | One per product (D12) |
| Colours and materials for filters | `ProductTag` (D10) | |
| Sale prices | `PriceList` type `sale`, optional `starts_at` / `ends_at` | D13 |
| Stock | Inventory item per variant at the Workshop location | above 0 → "Ready to ship" |
| VAT | Tax region Egypt, default rate 14%; EGP prices and the Egypt region tax inclusive | research R6 |

## Decisions (approved by Adel, 15 Dec 2026)

### D7. How a piece is sold, lead time, delivery class and care notes

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Small module `product_detail`, one row per product: `id` (prefix `pdet`), `lead_time_weeks` (whole number 0–52), `delivery_class` (`parcel` \| `team`, default `team`; `team` is delivered and installed by Casamia's team, not called `furniture` so it never reads as that category, Adel 16 Dec 2026), `care_notes` (text, translatable, may be empty), timestamps; link product ↔ detail one to one, removed with the product. A "Casamia details" panel on the product page | Typed and checked; care notes get Arabic through the translation editor like the name | One small module and migration |
| B | Product `metadata`: `lead_time_weeks`, `delivery_class`, `care_en`, `care_ar`, written by the same panel | No migration | Untyped keys; Arabic care notes outside the translation editor |

Added by Adel, 25 Dec 2026 (samples https://claude.ai/artifact/WHP5Ye4gQdvNdEEfxzdYgN, question 9 A):
`sold_as` (`made_to_order` \| `from_stock`, default `made_to_order`, also for the products already
in the shop). It drives Medusa's own stock settings on the product's variants
(`src/lib/sold-as.ts`), so the shop, the bag and the orders read only those.

### D8. Alt text of product photos

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | `ProductImage.metadata.alt_en` and `alt_ar`, typed in a "Photo descriptions" panel on the product page (one row per photo). Empty → the product name is used | No new table; same two fields as category photos (001 D2) | Lives in metadata |
| B | Table `product_image_text` (`alt_en`, `alt_ar`) linked to each image | Typed | A module for two text fields |

### D9. Fabric library

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Medusa's shared product option "Fabric" (Settings → Product options, not exclusive to one product). Each value is a fabric: its name is the value, its Arabic name comes from the translation editor, its photo and alt text come from the `category_media` photo panel, linked to the option value (a third link of 001 D2's module, removed with the value). A product adds the Fabric option and ticks the fabrics it offers; Medusa makes one variant per size × fabric, each with its own price | Built into Medusa 2.23.2; one place to rename or re-photo a fabric; no copy of fabric data | The owner works in Settings → Product options for the library |
| B | Own module `fabric` (`name`, photo, alt texts), link product ↔ fabric, and the product's Fabric option kept in step with it by a workflow | A "Fabrics" page of our own | Two copies of each fabric to keep in step; more code |

Found by id (Adel, 19 Dec 2026, code review question 2, option A): the store remembers the fabric
library's option id in `Store.metadata.fabric_option_id`, beside `seeded_at`. The seed writes it
when it makes or finds the option named "Fabric"; a one-time migration script
(`src/migration-scripts/remember-fabric-option.ts`) writes it for a store set up before. Every
reader (the photo panel, `GET /store/fabrics`, the placeholder catalogue) finds the library by
that id, so the owner may rename it.

### D10. Colour and material filters

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Medusa product tags. Each tag has a kind, `metadata.kind` = `colour` or `material`, picked in a small panel on the tag's page; its name is translated in the translation editor. The owner tags each product with its colours and materials (a sofa offered in green velvet and beige linen gets Green, Beige, Velvet, Linen). The filters list the tags of the products on the page | Native many-to-many; one way for every product, fabric or not | The owner tags fabric colours on each sofa by hand |
| B | Colour and material on each fabric (D9) and on the product's details (D7), as plain text | Fabric products get colours from their fabrics | Two sources; free text spelled differently ("Grey" / "Gray") splits a filter |

### D11. The owner's order of products

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | One shop order for every page: `Product.metadata.rank` (whole number), set on an admin page "Shop order" listing every product, with dragging and Move up / Move down. A page shows its products in that order; new products go to the end | One list to look after; the same order everywhere (shop, category, collection, sale, search ties) | A piece cannot lead in one category and trail in another |
| B | An order per category and per collection: `metadata.product_order` (list of product ids) on each, set in a panel on its page; pieces not listed come last, newest first | Each page ordered on its own | A list to keep for every category and collection |
| C | No owner's order: newest first | Nothing to set | The owner cannot put hero pieces first |

### D12. Collections and "Picked for you"

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Medusa's collections as they are: a product is in at most one collection. "Picked for you" is a collection whose `metadata.home_section` is `picked_for_you` (one more value in the photo panel's list, 001 D3) | Native; the admin's collection pages work as they are | A piece in "Picked for you" cannot also be in another collection at the same time |
| B | Collections hold any piece: module `collection_member` (`collection_id`, `product_id`, `rank`) with a panel on the collection page | A piece in several collections, ordered per collection | A module, a panel and two links to keep in step with Medusa's own collection field |

### D13. Sale prices as a percentage

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Medusa price lists (type sale) hold the sale prices. A "% off" panel on the price list page fills the chosen variants' sale prices from a percentage, worked out in the backend and rounded to the pound (15% off EGP 47,990 → 40,792); the owner can still type any price | Percentages and typed prices both work; prices stored are exactly those shown and charged | One panel and admin route |
| B | Sale prices typed only | Nothing to build | The owner works out every percentage by hand |

### D14. Looks (Shop the look)

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `look`: table `look` (`id` prefix `look`, `name` translatable, `rank`, `hidden`, timestamps) and table `look_pin` (`id` prefix `lpin`, `look_id`, `x` and `y` in thousandths of the photo's width and height, 0–1000, `rank`). Links: look ↔ photo (`category_media`, with alt texts), look → room (`ProductCategory`), pin → product. An admin page "Looks": upload the photo, click to place pins, pick each pin's product | Typed pins; a deleted product's pin can be found and dropped | Two tables |
| B | One table `look` with the pins as a JSON list (`[{x, y, product_id}]`) | One table | Pins unchecked; a deleted product leaves a dead id inside JSON |

Settled while building (Adel, 17 Dec 2026): a look keeps its room, which nothing shows yet, and it
may have none; several pins may link to one product (a table sold with its chairs), so a pin is a
place, not a piece; `x` and `y` are measured on the photo as it is shown, 16:9 cut from its centre,
in the back office and in the shop alike; deleting a product deletes its pins.

### D15. Reviews

One proposal; tell me if anything is missing. Module `review`, table `review`: `id` (prefix
`rev`), `display_name` (as the reviewer chose, e.g. "Mona A."), `body` (text), `locale` (`en` \|
`ar`, the language it was written in), `status` (`waiting` \| `approved` \| `rejected`, starts
`waiting`), `on_homepage` (boolean, default false; only approved reviews can be on it),
`approved_at` (date, empty until approved), timestamps (`created_at` is the date shown). Links:
review → product, review → order (one review per product per order). No star rating (spec
Assumptions). An admin page "Reviews" lists them by status with Approve, Reject and "Show on
homepage". Customers write them from a delivered order in feature 003.

### D16. The fabric swatch product

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | A normal product with the handle `fabric-swatches` and the Fabric option; its price is the swatch price (0 makes swatches free). Product pages with fabrics link to it when it is published | Nothing new to store | The owner must use that handle (written in the owner's guide) |
| B | The store's `metadata.swatch_product_id`, picked from a product list in a panel on the Store page | Any handle | A panel for a setting set once |

## Validation rules (from the spec)

- EGP amounts written in the admin are whole numbers (FR-003, research R5).
- A product can be published only with at least one photo, an English name and a price for every
  variant (FR-005).
- Variant `length`, `width`, `height` are in cm and kept as typed: fractions such as 220.5 are
  allowed and never rounded (Adel, 16 Dec 2026). A product can take a custom size
  rule only when every variant has the sides the rule needs (FR-014).
- `lead_time_weeks` 0–52 (D7), needed for a piece made to order. `delivery_class` and `sold_as` one of
  their two values. A product with a custom size rule is made to order: `from_stock` is refused for
  it, and a rule is refused for a product sold from stock.
- A rule's minimum is at most its maximum on every side; height is empty for area rules. Limits are
  whole cm from 1 to 1000.
- A variant added to a product that already has a rule starts without sizes (Medusa's form has
  none); it is left out of custom prices until they are typed.
- Two standard sizes of a product with the same size (volume or area) and the same other options
  but different prices: the rule cannot be picked, and the back office names the two sizes (the
  pricing would otherwise have to guess which price counts).
- Pins: `x` and `y` within 0–1000 (D14). One review per product per order (D15).
- Collections and tags: unknown `home_section` or `kind` values are ignored by the storefront
  (as in 001 D3).
- A collection's `home_section` is `picked_for_you` (D12) or `large_photo`: a large photo on the
  homepage (Adel, 17 Dec 2026, `docs/homepage-design.md`, Homepage part 2).

## State transitions

- **Product**: `draft` ⇄ `published` (the owner); hidden products leave pages, counts, search,
  sitemaps and recently viewed within 5 minutes (FR-051).
- **Variant**: created with `manage_inventory: true` and `allow_backorder: true` (Adel, 16 Dec 2026);
  the owner may untick either later. On a product sold from stock (D7; Adel, 25 Dec 2026):
  `allow_backorder` false for every variant each time the panel is saved, and for one added later;
  back to made to order, true again. A variant with `manage_inventory` unticked is not switched while
  an order for it is open.
- **Sale price**: `scheduled` (before `starts_at`) → `on` → `ended` (after `ends_at`, Egypt
  time); with no end date it stays `on` until the owner ends it.
- **Review**: `waiting` → `approved` or `rejected`; `approved` → `rejected` is allowed (the team
  changes its mind), and so is `rejected` → `approved`, so a wrong click can be undone (Adel, 19 Dec
  2026, https://claude.ai/artifact/VdRa5fS2j9DACuk1Xbquy1#questions, question 3 A); `on_homepage`
  can be true only while `approved`, and rejecting clears it.
- **Custom size price** (product page): `idle` → `asking` → `priced` | `outside limits` |
  `failed` (with "Try again") | `no rule` (the size rule was removed: the controls hide); a newer
  size cancels an older answer.
- **Catalogue snapshot** (storefront): as the 001 saved copy (`none` → `fresh` → `stale` →
  `fresh`), per language, for the whole catalogue (research R3).
