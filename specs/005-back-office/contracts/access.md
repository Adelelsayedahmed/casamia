# Contract: who may do what (feature 005)

The three roles of FR-013 to FR-018, as one list in code, `apps/backend/src/lib/access.ts`. The check
on `/admin*` (research R1) reads it on every request; anything not listed is refused. The menu
follows the same list (R2) but protects nothing by itself.

## Answers

| Who asks | Answer |
|---|---|
| Not signed in, an account that is off, an account with no role, a secret API key | 401; the dashboard goes to its sign-in page |
| Signed in, but not on the role's list | 403 `not_your_role`, "Your account can't do this. Ask the owner."; nothing is read or changed |
| On the list | The route, with its own checks |

An account that is off gets, at the sign-in page, the same words as a wrong password. A session or a
token from before the person's last new password is over too: Medusa ends only its cookie sessions.

The role is read from `staff_member` (D36) for every request, never from the session, so a change
applies from the next action (FR-019). While no staff row exists at all, the person signed in becomes
Owner (R3). `/admin/invites/accept` is the one route outside the check: the person has no account yet.

## Signing in (phase 1)

| Address | Answer |
|---|---|
| `POST /auth/user/emailpass` | The team's only way in, with the pause of FR-020 |
| `POST /auth/customer/email-link` | The customers' only way in (003) |
| `POST /auth/user/emailpass/register` | Only for an address with an invitation that still waits, else 400 `no_invitation`; so a stranger can't take an address before its owner, or learn who has an account |
| Either way in for any other kind of person, or by `GET`; `POST /auth/emailpass/user` | 404: Medusa would answer them, without the pause |

## Every role

`GET` and `POST /admin/users/me` (own name, and Medusa's other fields for one's own picture and notes),
`GET /admin/stores`, `GET /admin/feature-flags`,
`GET /admin/modules`, `GET /admin/plugins`, `GET /rbac/me/permissions`,
`GET /admin/layouts/configurations` and `GET /admin/layouts/:zone/configuration`: what the dashboard's
frame asks for. None holds customer data.

## Workshop (FR-017)

| Route | Limits |
|---|---|
| `GET /admin/workshop`, `GET /admin/workshop/:orderId` | Pieces, sizes, fabrics, quantities, stage, due day (`admin-api.md`). No name, phone, address, email, price or payment is in the answer, not only hidden |
| `POST /admin/orders/:id/stage` | Only to `in_production`, `quality_check`, `ready`; answers the workshop's own view of the order |

## Sales (FR-015, FR-016)

| Area | May | May not (Owner only) |
|---|---|---|
| Orders | Read, with the terms an order was placed under (`GET /admin/site-content/versions/:id`, feature 006); correct an address, email or phone (Medusa's order page: `POST /admin/orders/:id` with `email`, `shipping_address`, `billing_address` only); stages, delivery day, "Mark delivered"; cancel with nothing paid | Edit an order's pieces, its `metadata` |
| Money | Read payments; ask for a payment; record one | Refund, try again, record a transfer as sent; remove a payment; cancel an order with money paid; accept a cancellation request on one |
| Cancellation requests | Decline any; accept with nothing paid | Accept with money paid |
| Customers | Read, correct | Delete, groups |
| Products, prices, categories, collections | Read | Change anything |
| Stock | Read; change how many are in stock at the Workshop (`stocked_quantity` only) | Make or delete stock items and locations |
| Deliveries, consultations, returns, reviews | All, except settling a return's refund | Settle a return; the number of consultations at the same time |
| Codes, offers, looks, shop's order, size rules, delivery fees, newsletter, homepage content, reports, team, settings, uploads, Medusa's notifications and API keys | Nothing | All |

Consultations, route by route (phase 4), for Sales and the Owner alike: `GET` and
`POST /admin/consultations`, `POST /admin/consultations/:id`, `…/confirm`, `…/cancel`, `…/done`.

The panel tells Sales "The owner does this" where a refund, a removal or a paid order's cancel would
be (FR-016). It learns it from `can` in the panel's answer, not from the role's name.

## Owner

Every route, except those closed for everyone below and in feature 004.

## Closed for everyone (403 `use_casamia_panel`, `use_team_page` or `order_on_the_site`)

| Route | Why |
|---|---|
| `POST /admin/invites`, `POST /admin/invites/:id/resend`, `DELETE /admin/invites/:id`, `DELETE /admin/users/:id`, `POST /admin/users/:id` | The Team page keeps the person, the role and the invitation together, and always one Owner (`use_team_page`) |
| `POST /admin/orders/:id/fulfillments`, its `/:id/shipments`, and `POST /admin/fulfillments*` | An order is delivered once, with "Mark delivered" (FR-001). One sent with Medusa's button before this is still marked delivered, or taken back, by the Owner (`/:id/mark-as-delivered`, `/:id/cancel`) |
| `POST /admin/returns*`, `/admin/exchanges*`, `/admin/claims*` | Returns are ours (D42) and exchanges are a return and a new order |
| `POST /admin/order-edits/:id/shipping-method*` | An order has the one delivery it was placed with; a second one would be left out of its total. Medusa's page doesn't offer it |
| `POST /admin/draft-orders*`, `DELETE /admin/draft-orders*` | An order for a customer who called is placed on the site, which knows its delivery fee, custom sizes, stock and language (`order_on_the_site`). Their pages are taken out of the menu too (phase 8, T132) |

## Medusa's own actions that stay open, and what they refuse (phase 8, T132)

| Route | Refused |
|---|---|
| `POST /admin/order-edits` (Owner) | 409 `edit_delivered`: the order is already delivered. While an edit is open, "Mark delivered" is refused: confirm or cancel it first |
| `POST /admin/order-edits/:id/request`, `…/confirm` (Owner) | 409 `edit_amounts`: an order the money code can't work out, with more than 99 of a piece, half a pound, or a code that takes more off a piece than it costs. Nothing changes until it is put right |
| `POST /admin/orders/:id` with an email or an address (Sales and Owner) | 400 `details`, with `fields`: what checkout would refuse too. What is taken is kept as checkout keeps it: one name, the mobile with its country code, the governorate's code from its name in either language, and `address_2` as the apartment. Only what was sent is checked; the building only when `metadata` was |

## What the menu shows

`GET /admin/modules` answers Medusa's list with `rbac` added; `GET /rbac/me/permissions` answers
`{ permissions, roles: [{ id, name }], covered_roles: [] }`:

| Role | Names |
|---|---|
| Workshop | `casamia_workshop:read` |
| Sales | `order:read`, `order:update`, `order_address:update`, `customer:read`, `customer_address:read`, `customer:update`, `product:read`, `product_variant:read`, `inventory_item:read`, `inventory_level:read`, `inventory_level:update`, `price:read`, `payment:read`, `refund:read`, `fulfillment:read`, `casamia_workshop:read`, `casamia_deliveries:read`, `casamia_consultations:read`, `casamia_returns:read`, `casamia_reviews:read` |
| Owner | Every name the dashboard knows, less Users, Roles, Policies and the buttons closed above (`fulfillment:update` stays, to finish an order sent earlier), and all of `casamia_*`: also `casamia_shop:read` (Codes and offers, Custom size rules, Delivery fees, Looks, Newsletter, Shop order), `casamia_content:read`, `casamia_reports:read`, `casamia_team:read` |

## Tests (SC-004)

- Table-driven, integration: every method and address registered under `/admin`, Medusa's and ours,
  asked for as each role. The expected answer comes from this contract's list written out in the test,
  not from `access.ts`. A route on neither list fails the test.
- The Workshop's answers are searched for the test customer's name, mobile, address, email and every
  price.
- Playwright signs in as each role, walks the menu, and types every page's address.
