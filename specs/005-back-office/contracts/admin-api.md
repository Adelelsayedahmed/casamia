# Contract: the back office (feature 005)

Changes to `specs/003-cart-checkout/contracts/admin-api.md` and
`specs/004-paymob-payments/contracts/admin-api.md`, which stay in force. Every route is under
`/admin`, passes the role check first (`access.md`) and answers `{ code, message }` errors. Days are
`YYYY-MM-DD` in Egypt time. Every change writes its `team_change` line (D38) in the same workflow.
Changes to one order run under its lock (003). "Phase" is the plan's phase.

## Team (phase 1)

| Route | Body → answer | Errors |
|---|---|---|
| `GET /admin/team` | `{ people: { id, email, name: string \| null, role, status, invitedUntil: string \| null }[] }` | |
| `POST /admin/team` | `{ email, role }` → the list (201). Makes the invitation and sends it | `already_there` (409), `bad_email` (400) |
| `POST /admin/team/:id` | `{ role? , status?: "active" \| "off" }` → the list | `last_owner` (409), `not_found` |
| `POST /admin/team/:id/invite` | → the list; a new link, the old one stops working | `not_invited` (409) |

`off` for an invited person ends the invitation. `active` for someone switched off gives the account
back, or invites them again when they never made one. A person switched off is refused from their next
request (401), whatever their session says.

## Stages (phase 2)

### `POST /admin/orders/:id/stage`

Body: `{ from, to, confirmUnpaid?: true }`, `from` the stage the person saw. Answer: the whole panel,
or the workshop's view for Workshop.

| Code | When |
|---|---|
| `moved_meanwhile` (409) | The order is no longer at `from`; the answer carries the present stage |
| `not_a_move` (409) | Not the next stage nor an earlier one; `ready` straight from `placed` with something made to order. A delivered or cancelled order is no longer at `from`: `moved_meanwhile` |
| `cancel_request_waiting` (409) | To `in_production` while a cancellation request waits (FR-004) |
| `payment_waiting` (409) | To `in_production` while a requested payment is unpaid: names the amount; sent again with `confirmUnpaid`, it goes on. For Workshop: "Sales or the owner starts this one", without the amount (FR-004, FR-017) |

### The panel, `GET /admin/orders/:id/casamia` (003, 004), gains

```ts
progress: { stage: "placed" | "in_production" | "quality_check" | "ready" | "delivered" | "cancelled"
            dueDay: string | null; late: boolean
            next: string | null; back: string[]           // where it can go now
            timeline: { from: string | null; to: string; at: string; by: string | null; told: boolean }[] }
delivery: { day: string; from: string | null; to: string | null           // phase 3; null with no day
            carrier: "casamia" | "freight" | "courier" | null
            note: string | null; courierName: string | null; courierLink: string | null } | null
returns: PanelReturn[]                                    // phase 6
returnable: { lineId, name, photo, quantityLeft, reasons, madeToOrder }[]  // phase 6: what "Start a return" offers
```

`can` (004) gains `refund`, `removePayment`, `cancelPaid` and `settleReturn`, false for Sales; the
panel then says "The owner does this". Each line gains `madeToOrder`.

### Lists

- `GET /admin/workshop`: `{ orders: { id, number, stage, dueDay, late, pieces: { photo, name, size,
  measurements, fabric, quantity, madeToOrder }[] }[] }`, placed, in production and in quality check
  with something made to order, earliest due day first (FR-005). As built, a piece's choices come as
  `options: { name, value }[]` (Size, Fabric, or any other the owner names) and its measurements as
  `customSize: { lengthCm, widthCm, heightCm } | null`. `GET /admin/workshop/:orderId`: one of them, or
  one just made ready (to put a mistake right), with `next` and `back`; the order itself is the answer.
  Any other order is 404. Nothing about the customer or money is in either.
- `GET /admin/order-stages?stage=&late=&limit=&offset=`: `{ orders: { id, number, name, stage, dueDay,
  late, total }[], count, open }` (FR-006); `open` counts the open orders: `{ placed, in_production,
  quality_check, ready, late }`.

## Deliveries (phase 3)

- `POST /admin/orders/:id/delivery`: `{ seen, day, from?, to?, carrier?, note?, courierName?, courierLink? }`
  → the panel. `seen` is the whole `delivery` the panel showed, or null: what someone else saved meanwhile
  is not replaced. `day: null` removes the plan. Errors: `past_day` (a new day or new hours for a day that
  passed), `invalid` (400; also a day more than a year ahead), `closed_order`, `changed_meanwhile`,
  `cancel_request_waiting` (409; a new day or new hours while the customer asks to cancel). The customer is emailed only when the day or the hours
  differ from before. A save that changes nothing writes no line and sends nothing.
- `GET /admin/deliveries`: `{ noDay: Stop[], overdue: Stop[], days: { day, stops: Stop[] }[] }`, `Stop` =
  `{ id, number, stage, name, mobile, governorate, address, pieces, plan, toCollect,
  cancelAsked }`: `address` with
  the landmark, `pieces` as the workshop's (`name`, `options`, `customSize`, `quantity`), `plan` =
  `{ day, from, to, carrier, note, courierName, courierLink } | null`. The page reads it, and prints one
  day from what it already has: no address of its own.
- The panel's timeline has a line for each day set or removed: `to: "delivery_day"`, with `slot: { day,
  from, to } | null`.

## Consultations (phase 4)

```ts
type Consultation = { id, version: string    // another one after each change
                      place, plan, day, time, name, mobile, email: string | null, note: string | null
                      locale: "en" | "ar"; source: "site" | "team"
                      status: "waiting" | "confirmed" | "done" | "cancelled"
                      where: string | null; teamNote: string | null; sentAt: string
                      late: boolean             // waiting for over 24 hours (FR-024)
                      whatsapp: string | null } // the ready message's link, while confirmed
```

- `GET /admin/consultations?from=&to=&status=`: `{ consultations: Consultation[], atOnce, left: { day,
  time, left }[] }`. Waiting first, the longest wait at the top; then the confirmed, the soonest first;
  then the finished, the latest first. `status` may be given more than once (`status[]=`). `left` is
  filled when both `from` and `to` are given, 62 days apart at most.
- `POST /admin/consultations`: by hand, the drawer's fields, `status` `waiting` or `confirmed`, and
  `where` and `teamNote` if there are (201, `{ consultation }`). On any day from today, not only the 14
  the site offers; never into a full time.
- `POST /admin/consultations/:id`: `{ version, place?, plan?, day?, time?, where?, teamNote? }`, of one
  waiting or confirmed, which stays so; `…/confirm` (with the same fields, changed first), `…/cancel` and
  `…/done` (`{ version }`). `version` is the one it was read with. Each answers `{ consultation }` as it is
  after.
- Errors: `changed_meanwhile` (409, with `present`: the consultation as it is now), looked at first, when
  someone else changed it since that version; `full` (409), with the times that have a place that day;
  `past_day`, `mobile` and `email` (by hand), `invalid` (400); `not_waiting` (confirm), `not_confirmed`
  (done), `closed` (changing or cancelling one that is done or cancelled) (409); `not_found` (404).
  Whatever is refused changes nothing.
- A text with a control character is `invalid`, but for new lines and tabs in the two notes; so is a name
  with nothing visible in it. The site's bookings follow the same rule.
- The visitor is emailed, when they left an email, on confirming, on cancelling, and when the place, day,
  time or address of a confirmed one changes; never about a day that has passed.
- `POST /admin/casamia-settings` (003) gains `consultationsAtOnce` (whole number from 1 to 20; empty: 1).
  Each setting changed writes a `team_change` line. One left out stays as it is, and the panel sends only
  those changed on it; saves run one at a time, so two in the same moment are both kept.

## Homepage content (phase 5)

- `GET /admin/site-content`: `{ site, parts: { part, value, version, changedBy, changedAt }[] }`, today's
  words for a part never saved (`version: 0`); `site` is the shop's address, for "Open the site" and to
  show its own photos.
- `POST /admin/site-content/:part`: `{ value, version }` → that part. Errors: `not_found` (404, no such
  part), `changed_meanwhile` (409, with `present`: the present value, its version and who changed it),
  `invalid` (400, `{ missing: { path, message }[] }`, in the form's words: "Slide 2: the Arabic line is
  missing"), `no_such_page` (400, the same `missing`, naming each link). Only new or changed links are
  opened, only on the shop's own address (`STOREFRONT_URL`, or the first of `STORE_CORS`). `value` is
  `null` for a sale taken off.
- `POST /admin/site-content/photos?part=`: one photo, the file itself as the body, for `hero`, `sale`,
  `made_to_measure`, `designer` or `showroom` → `{ url, width, height }`. Errors: `not_a_photo` (not a
  JPEG, PNG or WebP, whatever its name says), `too_heavy` (over 10 MB), `too_small` (names the size
  needed).

## Returns (phase 6)

```ts
type PanelReturn = { id: string; status: "sent" | "accepted" | "declined" | "received" | "refunded"
                     items: { lineId, name, photo, quantity, reason, madeToOrder: boolean,
                              condition: "good" | "damaged" | null, sellAgain: boolean | null }[]
                     explanation: string | null; backBy: "collected" | "showroom"
                     tripFee: number; offered: number; amount: number | null
                     sentBack: number | null; onItsWay: number   // of the amount, still to be sent
                     comesTo: number | null   // while "received": money.md, rule 5
                     askedAt: string; askedBy: "customer" | "team"
                     answer: string | null; receivedAt: string | null; refundDue: string | null }
```

The requests are at `/admin/return-requests`: Medusa's own `GET /admin/returns` stays as it is, since its
order page reads it. Each change answers the panel, checked again under the order's lock.

- `GET /admin/return-requests?status=&limit=&offset=`: `{ returns, count }`. Without a status, those not
  over: waiting for an answer first, then those whose refund is due, then those settled whose money is not
  sent yet, then those on their way back. `refunded` lists those whose money is all sent.
- `POST /admin/orders/:id/returns`: started by hand: `{ items, explanation?, backBy }` (201), accepted at
  once. The team can start one any day after the delivery; a piece made to order still only when
  something is wrong with it. `…/returns/quote`: what would come back, as the store's.
- `POST /admin/return-requests/:id/accept`; `…/decline` `{ answer }`, a reason with something to read in
  it, also for one accepted whose pieces are not back; `…/receive` `{ items: { lineId, condition, sellAgain }[] }`, every piece of it once, which raises the
  stock of the pieces to sell again (from stock only).
- `POST /admin/return-requests/:id/settle` `{ amount, seen }` (Owner): the return lowers the order's costs
  and the refunds are made (`money.md`); Paymob's go at once, a bank transfer waits to be recorded as sent
  (004), and `refundDue` stays until then. A payment asked for above what is left to pay is ended.
- Errors: `not_returnable` (409), `not_found` (404), `answered`, `not_accepted`, `not_received`,
  `money_moved` (as 004's `seen`, here with `stillToPay` too) and `too_much` (409 each).

## Reports (phase 7)

- `GET /admin/reports?from=&to=`: `{ placed: { count, total }, cancelled: { count, total }, collected:
  { way, amount }[], refunded, net, bestSellers: { productId, name, photo, pieces, amount }[], stillToPay:
  { orders: { id, number, name, amount }[], total }, notCounted: { id, number, name }[] }`
  (`money.md`, Reports). `collected` always has the
  five ways, 0 included. `productId` is null for a piece written by hand on an order; `name` and `photo`
  are the product's of today, or the order's when the product was deleted.
- `GET /admin/reports/export?from=&to=`: the same figures as a CSV that opens in Excel with its Arabic:
  `casamia-report-<from>-to-<to>.csv`, one table with the columns `Part,Name,Order,How many,Amount (EGP)`,
  amounts as plain numbers, and a name that a spreadsheet would run as a formula written as text.
- Both need the two days, YYYY-MM-DD, real days of this century with `from` not after `to`, and nothing
  else; anything else is `400 invalid`.
