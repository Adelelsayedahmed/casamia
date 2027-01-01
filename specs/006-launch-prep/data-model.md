# Data model: Launch prep (feature 006)

Phase 1 of `/speckit-plan`, 2027-01-01.

**Status: chosen while Adel was away** (1 Jan 2027: "go ahead with 006", the recommended option in each, listed
in the pull request for his review). The numbering continues 005's D36–D43.

One new small table (D45). Everything else uses records that exist.

## D44. The pages and the seller's details

Ten more parts of `site_content` (D41), no migration: `part` is a free text with its own rules in
`packages/site-content`.

| Part | Value |
|---|---|
| `page_delivery`, `page_payment`, `page_cancellations`, `page_returns`, `page_warranty`, `page_made_to_measure`, `page_care`, `page_privacy`, `page_terms` | `title` (both languages, up to 80 characters); `parts`: 1 to 30 of `heading` (both, up to 120) and `text` (both, up to 5,000) |
| `seller` | `name`, `address` (both languages, or none), `phone` (as written, up to 30), `email`, `register` (commercial register number), `tax` (tax card number), each "" until entered |

`page_*` names are `PagePart`. A part never saved reads as the starting words, version 0, with the day those
words were written (`PAGES_WRITTEN`, a constant beside them).

Other option: a table `page` with a row per part. More to build, with nothing gained at nine pages.

## D45. Every wording of a page

| Option | How | Good | Less good |
|---|---|---|---|
| **A (chosen)** | Table `site_content_version` in the same module: `id` (prefix `contv`), `part`, `version`, `value` (json), timestamps; unique (`part`, `version`). Written with each save of a `page_*` part, in the same step | The words an order was placed under can be read for good | One small migration |
| B | Nothing; only the day is known | No migration | Nobody can say what the customer agreed to |

Version 0 is the code's starting words; the first save keeps them too, as version 0, so they stay readable
after the code changes.

## D46. What the customer agreed to, on the order

`Order.metadata.terms`: `{ "page_terms": <version>, "page_returns": <version> }`. Written on the bag when
"Place order" is pressed, and carried to the order with the bag's other notes (as `locale` and `code` are,
003 D27). An order placed before this feature has none, and the panel says nothing.

## D47. The cookie choice

A first-party cookie on the visitor's device, `casamia_consent`: `<what was asked>.<measuring 0|1><advertising
0|1>.<day>`, such as `1.10.2027-01-15`. For 6 months, `SameSite=Lax`, `Secure` on https. Nothing is kept on the
server. Another "what was asked" number means it is asked again (FR-016).

## Kept nowhere

The launch check's answers, the lists shown before clearing or erasing, and a person's file (written where the
owner runs the command, mode 600).

## What the commands touch

### Clearing the trial (`contracts/commands.md`)

Every table of the database is in exactly one list, and a test holds the lists to the real database:

- **cleared**: orders and everything under them, payments, refunds, returns, requests, bags, customers and
  their sign-ins, bookings, sign-ups, reviews, wishlists, reservations, sent emails, finished background work,
  codes' use counts;
- **partly**: products, looks, collections and their photos, fabrics and options (the example ones go, by web
  address); the history (`team_change`: lines about orders, returns and bookings go); sign-ins (`auth_identity`,
  `provider_identity`: the team's stay);
- **kept**: everything else.

### Erasing a person

Removed: account, sign-in, saved addresses, wishlist, open bags, bookings, newsletter sign-up, emails sent to
them, finished background work that names them. Made nameless on orders, payments, returns and requests: name,
email, mobile, address (the governorate stays, for the reports), notes they wrote, and what Paymob's session
kept of them. A review keeps its words and loses its name.
