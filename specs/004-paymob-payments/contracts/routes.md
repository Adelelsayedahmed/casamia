# Contract: the storefront's new pages and routes (feature 004)

Added to `specs/003-cart-checkout/contracts/routes.md`, whose rules stay: under `/en/…` and
`/ar/…`, drawn on each visit, `noindex`, `Cache-Control: private, no-store`, not in the sitemaps.
Looks are picked by Adel from samples in their phase.

## Pages

| Page | Path | Phase | Notes |
|---|---|---|---|
| Checkout (changed) | `/checkout` | 1 | "How would you like to pay?": "Cash on delivery" (003's note) and "Pay online" (the ways, from the backend's integration list). The button reads "Place order and pay" for online. While a payment is open: "Your payment is open on Paymob's page", "Return to payment", "Pay on delivery instead" |
| Bag (changed) | `/bag` | 1 | While a payment is open: the same note and buttons; the quantities and code can't be changed |
| Paying (the return page) | `/checkout/paying` | 1 | Paymob sends the shopper here. It asks the backend every 2 s for up to 2 minutes (`GET …/payment`): placed → the order page with `?placed=1`; failed → `/checkout?payment=failed` ("Your payment didn't go through. Try again or choose cash on delivery."); still pending after 2 minutes → "We'll email you as soon as your payment is confirmed. Your bag is kept." Paymob's query values are ignored |
| Order (changed) | `/orders/{id}/{key}` and `/account/orders/{id}` | 1–4 | The "Payment" part: each payment, refund, total paid, still to pay; a waiting request with "Pay now" (phase 3) |
| Pay a requested payment | `/pay/{requestId}/{key}` | 3 | The order number, the amount, until when; "Pay EGP 25,547" → Paymob. `?payment=failed`: "Your payment didn't go through. You can try again." Paid: "Thank you, Karim"; ended or replaced: says so; each with "View your order". A wrong link: the site's not-found page |
| Paying a request (return page) | `/pay/{requestId}/{key}/done` | 3 | As `/checkout/paying`, then the pay page in its place, which thanks the customer or says it didn't go through |

## Route handlers (storefront server → backend, `contracts/store-api.md`)

| Handler | What it does | Phase |
|---|---|---|
| `POST /api/checkout/place` (changed) | Sends `payment`; for online, answers `{ paymobUrl }` and the page goes there | 1 |
| `GET /api/checkout/payment` | The return page's question | 1 |
| `POST /api/checkout/payment/release` | "Pay on delivery instead", "Change the bag" | 1 |
| `POST /api/pay/{requestId}/{key}` | "Pay EGP 25,547": answers `{ paymobUrl }` and the page goes there | 3 |
| `GET /api/pay/{requestId}/{key}/payment` | The return page's question | 3 |

## Security headers

The checkout and pay pages only link to Paymob (a full page change); no Paymob script or frame is
loaded, so the content security policy is unchanged (FR-003).
