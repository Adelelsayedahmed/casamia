# Contract: the storefront's new pages and routes (feature 003)

Every page is under `/en/…` and `/ar/…` (`dir="rtl"` in Arabic). All of them are drawn on each
visit, with `<meta name="robots" content="noindex">` and `Cache-Control: private, no-store`, and
none is in the sitemaps (FR-045). Their looks are picked by Adel from samples in their phase
(FR-044). `src/lib/routes.ts` adds each page to `BUILT` in its phase, so the header's Bag and
Account links and the product page's "Add to bag" stop leading to "coming soon".

## Pages

| Page | Path | Phase | Notes |
|---|---|---|---|
| Bag | `/bag` | 1 | Empty bag: a line and a link to `/shop` |
| "Added to bag" | a panel on the product page | 1 | The piece added, "View bag" and keep shopping; no motion with reduced motion |
| Checkout | `/checkout` | 2 | An empty bag goes to `/bag` |
| Order (with the confirmation) | `/orders/{id}/{key}` | 2 | After placing, `?placed=1` adds the thank-you and what happens next above the order (FR-017) |
| Sign in | `/account/sign-in` | 5 | `?next=` (a path on this site only) and `?save=` (a product id for the wishlist) |
| Sign-in link | `/account/sign-in/link?e={email}&k={key}` | 5 | Signs in on the server, then goes to `next`; a bad link shows "this link has expired or was used" and offers a new one |
| Account: orders | `/account` | 5 | Newest first |
| Account: one order | `/account/orders/{id}` | 5 | The same parts as the order page, checked by session |
| Account: addresses | `/account/addresses` | 5 | |
| Account: wishlist | `/account/wishlist` | 5 | |
| Unsubscribe | `/newsletter/unsubscribe?e={email}&k={key}` | 6 | Confirms on the page (FR-039) |

Signed-out visits to `/account…` go to `/account/sign-in?next=…`. A `next` that is not a path on
this site is dropped (no open redirect).

## Route handlers (storefront server → backend, `contracts/store-api.md`)

| Handler | What it does |
|---|---|
| `GET /api/bag` | Makes or finds the bag (cookie), runs `check`, answers the `BagView` |
| `POST /api/bag/lines` | `{ variantId, quantity?, customSize? }` → `bag-lines` |
| `PATCH /api/bag/lines/{lineId}` | `{ quantity }` (0 removes) |
| `DELETE /api/bag/lines/{lineId}` | |
| `POST /api/bag/coupon` · `DELETE /api/bag/coupon` | `{ code }` |
| `POST /api/checkout/details` | `{ name, mobile, email, governorate, city, street, building, floor, apartment, landmark }` (the mobile in E.164; "save for next time" comes with accounts); saves them on the bag, which sets the fee; answers the `BagView`. No bag: `404 no_bag` |
| `POST /api/checkout/place` | `{ expectedTotal }`; answers `{ address }`, the order page's address with `?placed=1`, and clears both bag cookies. Refused: `{ error, bag?, fields? }` with the backend's status, the cookies kept |
| `POST /api/orders/{id}/{key}/cancel-request` · `…/reviews` | As the backend routes |
| `POST /api/account/sign-in-link` · `POST /api/account/sign-out` | |
| `GET`, `POST`, `PATCH`, `DELETE /api/account/addresses…` | Saved addresses (FR-035) |
| `POST /api/wishlist` · `DELETE /api/wishlist/{productId}` | A guest gets `401` with the sign-in address to go to |
| `POST /api/newsletter` | The footer's sign-up, now saved (FR-038) |

Every handler that changes the bag writes `casamia_bag_n`. Each handler answers in under 2.5 s, or
with a "try again" error; nothing is half done when the backend is down (US2 scenario 9).

## Cookies

| Cookie | Readable by scripts | Holds | Life |
|---|---|---|---|
| `casamia_bag` | no | The cart id | 30 days, renewed on each change |
| `casamia_bag_n` | yes | The number of pieces, for "Bag (n)" | as above |
| `casamia_session` | no | The customer's token | 30 days |
| `casamia_signed_in` | yes | `1` when signed in, for the header's Account link | 30 days |

All are `SameSite=Lax`, `Path=/`, and `Secure` on https.
