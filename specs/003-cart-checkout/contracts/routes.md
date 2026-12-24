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
| Order (with the confirmation) | `/orders/{id}/{key}` | 2 | After placing, `?placed=1` adds the thank-you and what happens next above the order (FR-017) `?review={productId}` (phase 6, from the "Order delivered" email) opens that piece's review form when it can be reviewed |
| Sign in | `/account/sign-in` | 5 | `?next=` (a path on this site only) and `?save=` (a product id for the wishlist) |
| Sign-in link | `/account/sign-in/link?email={email}&key={key}&next=…&save=…` | 5 | The page signs in from the browser (`POST /api/account/sign-in`), then goes to `next`; a bad link shows "this link has expired or was used" and offers a new one |
| Account: orders | `/account` | 5 | Newest first |
| Account: one order | `/account/orders/{id}` | 5 | The same parts as the order page, checked by session; `?review=` as on the order page |
| Account: addresses | `/account/addresses` | 5 | |
| Account: wishlist | `/account/wishlist` | 5 | |
| Unsubscribe | `/newsletter/unsubscribe?e={email}&k={key}` | 6 | The page unsubscribes from the browser as it opens (`POST /api/newsletter/unsubscribe`), so a mail scanner opening the link does nothing, then confirms; a wrong or cut link says "This link doesn't work" (FR-039) |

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
| `POST /api/checkout/place` | `{ expectedTotal, saveAddress? }`; answers `{ address }`, the order page's address with `?placed=1`, and clears both bag cookies. Signed in, `saveAddress` (an address without the email, and `isDefault`) is saved to the account once the order is placed ("Save this address for next time"); one that can't be saved leaves the order placed. Refused: `{ error, bag?, fields? }` with the backend's status, the cookies kept |
| `POST /api/orders/{id}/{key}/cancel-request` · `…/reviews` | As the backend routes |
| `POST /api/account/sign-in-link` | `{ email, next?, save? }` in the page's language, with the shopper's address; `202`, the same for any email |
| `POST /api/account/sign-in` | `{ email, key, next?, save? }`, sent by the link's page from the browser (a mail scanner opening the link uses nothing). The first sign-in makes the account; the device's bag joins the account's (research R11); `save` is saved to the wishlist; answers `{ address }`: `next` on this site, else `/account`. A wrong, expired or used link: `401 link` |
| `POST /api/account/sign-out` | Drops the session's cookies and the bag's |
| `POST /api/account/addresses` · `PATCH`, `DELETE /api/account/addresses/{id}` | Saved addresses (FR-035); each answers the account's addresses, the default first. Fields to fix: `400 details` with `fields`. Signed out: `401` |
| `POST /api/account/orders/{id}/cancel-request` · `…/reviews` | As the order page's, checked by the session |
| `GET /api/wishlist` · `POST /api/wishlist` · `DELETE /api/wishlist/{productId}` | The wishlist in the page's language; `POST { productId, next }`. A guest gets `401` with the sign-in address to go to (`?next=…&save=…`) |
| `POST /api/newsletter` | `{ email }` in the page's language, with the shopper's address: the footer's sign-up, now saved (FR-038) |
| `POST /api/newsletter/unsubscribe` | `{ email, key }`, sent by the unsubscribe page from the browser (FR-039) |

Every handler that changes the bag writes `casamia_bag_n`. Each handler answers in under 2.5 s, or
with a "try again" error; nothing is half done when the backend is down (US2 scenario 9).

## Cookies

| Cookie | Readable by scripts | Holds | Life |
|---|---|---|---|
| `casamia_bag` | no | The cart id | 30 days, renewed on each change |
| `casamia_bag_n` | yes | The number of pieces, for "Bag (n)" | as above |
| `casamia_session` | no | The customer's token | 30 days |
| `casamia_signed_in` | yes | `1` when signed in, for "Save to wishlist" and "Bag (n)" on pages that are the same for everyone | 30 days |

All are `SameSite=Lax`, `Path=/`, and `Secure` on https.
