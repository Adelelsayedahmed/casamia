# Contract: pages and the order's terms (US1, US2)

## Addresses (`/en` and `/ar`)

| Page | Address | Part |
|---|---|---|
| Delivery | `/help/delivery` | `page_delivery` |
| Payment | `/help/payment` | `page_payment` |
| Cancellation policy | `/help/cancellations` | `page_cancellations` |
| Returns | `/help/returns` | `page_returns` |
| Warranty | `/help/warranty` | `page_warranty` |
| Made-to-measure orders | `/help/made-to-measure` | `page_made_to_measure` |
| Care | `/help/care` | `page_care` |
| Privacy | `/privacy` | `page_privacy` |
| Terms | `/terms` | `page_terms` |

Public, indexable, in the sitemaps. Another `/help/<word>` is the 404. "Coming soon" stays for a link the owner
types to a page that does not exist; no link of the code leads there.

The footer's Help links start as: Delivery, Returns, Warranty, Payment, Cancellation policy, Made-to-measure
orders, Care (the owner's own list once saved). Privacy and Terms stay beside the copyright line.

## What a page shows

Title; "Last changed 1 January 2027"; each part's heading and text. Then, on:

- **Delivery**: a table of the 27 governorates, by name in the page's language, with the fee (`EGP 1,500`,
  "Free") or "Ask on WhatsApp";
- **Terms** and **Privacy**: "The seller" with what is entered of the seller's details, each with its name;
- **Cookies** (on Privacy, when something is measured): a button that opens the choices.

Every help page ends with "Questions?" and WhatsApp, phone and email, whichever are entered.

## What the starting words must say

Each rule is the shop's own (`docs/decisions.md`), and a test checks the numbers against the code's constants
(14, 30 and 7 days, 30%, 14% VAT) or the emails' (5 to 14 working days).

| Page | Must say |
|---|---|
| Delivery | anywhere in Egypt; one fee for a governorate, whatever the order holds; VAT included; everything arrives together; the team calls to agree on a day; large pieces are brought in and installed; small ones may come by courier |
| Payment | the full price online (cards, Apple Pay, wallets, installments) through Paymob, or cash on delivery; a payment may be asked for before a cash order is made; the card's full number never reaches the shop; prices include 14% VAT |
| Cancellation | every cancellation is a request the team answers; before production a full refund; after it has started up to 30% may be kept; how money goes back |
| Returns | 14 days, unused, for pieces sold from stock; made to order only when faulty, damaged or not what was ordered, 30 days; how to ask; who pays for the trip; 7 days for the money |
| Warranty | 2 years against making faults for furniture and mattresses, from delivery; 30 days for anything faulty; what it covers (repair, parts, the trip) and does not (wear, misuse, changes made by others); how to ask |
| Made to measure | which pieces; the sizes are chosen on the page; the price shown is the price; the time to make; no return without a fault; fabrics are the shop's own |
| Care | linen and cotton, wool, leather, wood, stone, mattresses |
| Privacy | FR-036, with the services that receive data (hosting, photo storage, email, Paymob, WhatsApp, and Google Analytics and Meta's adverts after a yes) |
| Terms | the seller; the order and when it is accepted; prices; changing an order within 7 working days; delivery; which pages are part of them (Delivery, Returns, Warranty, Cancellation, Made to measure); the law of Egypt |

Nowhere the word Cairo, unless the owner types it in an address.

## Store API

`GET /store/site-pages` → `{ seller, pages: { page_delivery: { title, parts, version, day }, … } }`, `day` as
`YYYY-MM-DD` in Egypt. No names of who saved. Fees come from the checkout's own reading,
`GET /store/delivery-fees` (003), kept for as long as the pages' words.

The site holds the answer to its shape only, so a page saved before a rule was made stricter still shows, and a
page the backend doesn't know is its own error page, not the others'. Before the backend has ever answered, each
page is the site's error page with "Try again", never the starting words.

## Back office

`/app/pages`, the Owner only (what 005's `contracts/access.md` gives no other role is):
the nine pages and "Seller's details", each with who saved it last, in the editor of 005. The routes are 005's
`/admin/site-content` (now with `?of=pages`) and `/admin/site-content/:part`, and
`GET /admin/site-content/versions/:id` (the Owner and Sales; `not_found` for another id) → `{ title, parts, day }`.

A save may be 1 MB, a page at its longest in both languages. Refusals are 005's: `content_missing`,
`changed_meanwhile`, `no_such_page`.

## The order's terms

- Checkout, above the button: "By placing your order you agree to the [terms] and the [returns policy]." The
  links open in a new tab.
- `POST /store/carts/:id/place` keeps the wordings not kept yet (D45) and notes them on the bag (D46), once the bag is
  checked and before the order is made or the payment page opens.
- "Order placed" ends with **Good to know**: change or correct the order within 7 working days, until it is
  delivered; what can be
  returned and until when, by what the order holds; the warranty of furniture and mattresses, in the same words on
  every order, as nothing in a piece says for certain that it is furniture; links to Terms, Returns, Warranty and
  Cancellation; then the seller's details, those entered.
- The "Casamia order" panel: "Agreed to", with "Terms of 3 Jan 2027", "Returns policy of 1 Jan 2027" and the
  other pages that are part of the terms; each
  opens its words, in the customer's language.
- The product page's and the order's page's return lines link to `/help/returns`.
