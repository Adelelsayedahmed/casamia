# Contract: pages and routes the visitor uses (feature 005)

Added to 003's and 004's `contracts/routes.md`, whose rules stay. Looks are picked by Adel from
samples in their phase.

## The site

| Page | Path | Phase | Notes |
|---|---|---|---|
| Order (changed) | `/orders/{id}/{key}`, `/account/orders/{id}` | 2, 3, 6 | The steps in place of the status line; the delivery day; "Your pieces arrive together, in about 6 weeks"; "Ask to return" and the requests |
| Ask to return | `/orders/{id}/{key}/return`, `/account/orders/{id}/return` | 6 | Pieces, quantities, reason, explanation, collected or showroom, what comes back; private, `noindex`. Back to the order page when nothing can be returned |
| Checkout (changed) | `/checkout` | 2, 6 | "arrive together" for a mixed order; whether each piece can be returned: "Return within 14 days, unused" or "Made for you: returned only if something is wrong with it" |
| Product (changed) | `/products/{handle}` | 6 | A row "Returns": "Within 14 days, unused" or "Made for you: only if something is wrong with it"; none for a choice that is sold out |
| Booking drawer (changed) | every page | 4 | The backend's days and times; full ones closed; sending, not sent, taken meanwhile |
| Homepage, header, footer | every page | 5 | The same design, words and photos from the back office |

| Handler | Backend route | Phase |
|---|---|---|
| `GET /api/booking/times`, `POST /api/booking` | `GET /store/consultations/times`, `POST /store/consultations` | 4 |
| `POST /api/orders/{id}/{key}/returns` and `/quote`; `POST /api/account/orders/{id}/returns` and `/quote` | the returns routes; asking answers `{}` (201), as the order page is read again. It gives the shop 10 seconds: asked twice, the second would be refused | 6 |

## The back office (English)

| Page | Path under `/app` | Who | Phase |
|---|---|---|---|
| Team | `/team` | Owner | 1 |
| Workshop | `/workshop`, `/workshop/{order}` | All | 2 |
| Orders by stage | a part above Medusa's orders list | Owner, Sales | 2 |
| Stage, timeline and delivery | the "Casamia order" panel | Owner, Sales | 2, 3 |
| Deliveries, and the day's sheet | `/deliveries` | Owner, Sales | 3 |
| Consultations | `/consultations` | Owner, Sales | 4 |
| Homepage content | `/homepage-content` | Owner | 5 |
| Returns | `/returns`, and on the panel | Owner, Sales | 6 |
| Reports | `/reports` | Owner | 7 |
