# Data model: Back office (feature 005)

Phase 1 of `/speckit-plan`, 2026-12-26.

**Status: approved by Adel on 26 Dec 2026** (https://claude.ai/artifact/5RwFadymLWxXwFgey89nup):
the recommended option in each decision (D36 A, D37 A, D38 A, D41 A, D42 A; D39, D40 and D43 as
proposed), with the correction to FR-020. The other options stay below for the record. Any change
goes back to Adel first (constitution, Data Model Decisions). The numbering continues 001's D1–D6,
002's D7–D16, 003's D17–D28 and 004's D29–D35, so every decision has one name.

Feature 005 adds **six small custom modules**, one table each: `staff_member` (D36),
`order_progress` (D37), `team_change` (D38), `consultation` (D40), `site_content` (D41) and
`return_request` (D42), and a few extra fields on records that exist (D39, D42, D43). Orders,
payments, refunds, stock, people's accounts and passwords stay in Medusa 2.23.2's own records and
004's.

## Already decided

| What | Where it is stored | Decided |
|---|---|---|
| Delivered and cancelled | Medusa's order and its one fulfilment, as in 003 | Adel, 20 Dec 2026 (003 data model) |
| One stage for the whole order, delivered once | The spec (FR-001) | Adel, 26 Dec 2026 (`docs/decisions.md`) |
| The money on an order | Medusa's payments and 004's `order_refund` (D30, D32) | Adel, 24 Dec 2026 |
| The team's email address | `Store.metadata.orders_email` (D24) | Adel, 20 Dec 2026 |
| Three roles, one per person | The spec (FR-013 to FR-017) | Adel, 26 Dec 2026 |

## Medusa's own models used as they are

| Spec entity | Medusa model | Notes |
|---|---|---|
| Staff member's account | `User`, its sign-in in the auth module | Name, email, password; the role is ours (D36) |
| Invitation | `Invite` | Works once, 7 days; deleted when accepted |
| Pieces in stock | `InventoryLevel` at the Workshop | Raised when a returned piece can be sold again |
| Photos of the homepage | Medusa's file module (R2) | Only the address is kept (D41) |

## Decisions (approved by Adel, 26 Dec 2026)

### D36. Staff accounts and roles

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `staff`, table `staff_member`: `id` (prefix `staff`), `email` (unique, lower case), `role` (`owner` \| `sales` \| `workshop`), `status` (`invited` \| `active` \| `off`), `user_id` (Medusa's user, empty while invited, unique), timestamps | One clear list of people; only the Owner's page can write it; a person switched off stays named in the history | One small module and migration |
| B | The role in Medusa's own user record (`User.metadata.role`) | No new table | **Any signed-in person can change their own user record, so Sales could make themselves Owner**; an invited person has no record yet |

Medusa's own roles module is not an option: it needs a paid licence (research R1).

### D37. An order's stage, due day and delivery

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `order_progress`, table `order_progress`, one row per order, linked to it: `id` (prefix `oprog`), `stage` (`placed` \| `in_production` \| `quality_check` \| `ready`), `production_started` (true once it was ever in production), `has_made_to_order`, `due_day`, `open` (false once delivered or cancelled); the delivery: `delivery_day`, `delivery_from`, `delivery_to`, `carrier` (`casamia` \| `freight` \| `courier`), `delivery_note`, `courier_name`, `courier_link`; timestamps | The workshop's list, the Deliveries page and the late orders are found at once, sorted by day; typed fields the database checks | One small module and migration |
| B | The same fields inside `Order.metadata` | No migration | Finding "ready with no day" or "late" means reading every order; Medusa's own order page and requests can overwrite it |

Delivered and Cancelled are not stored again: they stay Medusa's, so the two can never disagree. An
order placed before this feature has no row and shows as "Placed" until its first move.

### D38. Who did what, and when

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `team_change`, table `team_change`, one line for each change, never edited: `id` (prefix `tchg`), `what` (`order` \| `consultation` \| `return` \| `content` \| `staff` \| `settings`), `about` (the id of that order, booking, …), `action` (such as `stage`, `delivery_day`, `confirmed`, `saved`), `from` and `to` (short texts such as `placed` → `in_production`; no customer details), `by` (user id), `created_at` | The order's timeline, the content page's "last changed by" and FR-021 all from one place | One small module and migration |
| B | "Last changed by" and "when" on each record | No extra table | Only the last change is known, and FR-002 asks for the whole timeline |

Payments and refunds keep who made them already (D30, D32); they are not written twice.

### D39. What the customer was told about each piece (one proposal)

Two fields on each order line when the order is placed, `LineItem.metadata`: `made_to_order` (true
or false) and `lead_time_weeks` (empty for a piece from stock). Today the shop works this out again
from the present stock, so the answer changes after the order; returns, the due day and the
workshop's list need it as it was. The due day is the day of the order plus its longest lead time.

### D40. Consultations (one proposal)

Module `consultation`, table `consultation`: `id` (prefix `cons`), `place` (`showroom` \| `home` \|
`video`, the drawer's three), `plan` (`piece` \| `room` \| `home`, as the drawer offers it), `day`, `time` (one of the five),
`name`, `mobile`, `email` (may be empty), `note` (may be empty), `locale` (`en` \| `ar`), `source`
(`site` \| `team`), `status` (`waiting` \| `confirmed` \| `done` \| `cancelled`), `where` (the
address or video link, typed by the team), `team_note`, timestamps. It is not linked to a customer's
account: a booking is made without one.

Added while it was built (phase 4), for Adel's review: `where` is up to 500 characters and `team_note`
up to 1,000, which the database checks as it does `name` (1 to 100) and `note` (1,000); and an index on
`day` and `status` together, so the calendar and the places left are found without reading every booking.
A change names the version it was made on; that is `updated_at`, and no field of its own.

How many at the same time: one number in `Store.metadata.consultations_at_once`, 1 or more, empty
means 1, beside the shop's other settings (D24, D34).

### D41. Homepage content

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `site_content`, one row for each of the twelve parts: `id` (prefix `cont`), `part` (unique; list below), `value` (the part's words, photos' addresses and links in English and Arabic, checked against the same rules the site uses), `version` (goes up with every save), timestamps | The site already reads its content in exactly these parts, so no section changes; a new field later needs no migration; two owners editing different parts never clash | Inside a part the database checks nothing; our code does, before every save and again on the site |
| B | A table for each kind of thing: slides, links, top-bar lines, photos, banners (about seven tables) | The database checks each field | Seven tables, their migrations and joins for one page, and a migration for every new field |

Parts: `top_bar`, `header_links`, `help_links`, `more_links`, `contact`, `newsletter`,
`payment_badges`, `hero`, `sale`, `made_to_measure`, `designer`, `showroom`. A part without a row
shows today's words and photos, so the site looks the same on the first day.

### D42. Returns

| Option | How | Good | Less good |
|---|---|---|---|
| **A (recommended)** | Module `return_request`, table `return_request`, linked to its order: `id` (prefix `rret`), `status` (`sent` \| `accepted` \| `declined` \| `received` \| `refunded`), `items` (a list: the order line, the quantity, the reason `changed_mind` \| `faulty` (faulty or damaged) \| `wrong_piece` (not what was ordered), once received its condition `good` \| `damaged`, and whether it can be sold again), `explanation`, `back_by` (`collected` \| `showroom`), `trip_fee` and `offered` (what the trip costs the customer and what they were told they get back, as on the day of the request), `asked_by` (`customer` \| `team`), `answer` (the team's reason when declined), `received_at`, `amount` (what the Owner settled, empty until then), timestamps. `order_refund` (D32) gains the reason `returned` and `return_id` | The request, the answer, the trip and the refund the spec asks for, with 004's refunds as they are | One small module and migration, and one change to `order_refund` |
| B | Medusa's own returns, with the missing parts in their `metadata` | Medusa's order page shows them | They have no "sent, waiting for the team" step, need a return shipping option, and work out and pay their own refund with the buttons 004 closed, so the two would disagree on the money |

Added after the review of phase 6, for Adel's review: `delivery` on `return_request` (whole pounds, 0 or
more: the first delivery's fee in what was offered, then in what was settled) and `paid` in each of its
`items` (what was paid for those pieces). Without them the fee could go back twice, and pieces asked for
again after a no could come to a pound more than the line.

### D43. Extra fields on records that exist (one proposal)

| Record | Field | What it holds |
|---|---|---|
| Order line | `metadata.made_to_order`, `metadata.lead_time_weeks` | D39 |
| Store | `metadata.consultations_at_once` | D40 |
| `order_refund` (004) | `reason` gains `returned`; `return_id` (text, empty for other refunds) | D42 |

Reports store nothing (research R11). Wrong passwords are counted in Redis for 15 minutes, not in the
database (R3).

## Correction to the spec, approved with it

**FR-020: the link for a new password works for 15 minutes, not 30.** The time is fixed inside
Medusa. The person can ask for another link at once. Keeping 30 would mean building our own password
links beside Medusa's, which are safe and tested.

## Validation rules (from the spec)

- `staff_member`: a valid email, one role; at least one `active` Owner always, checked under one lock
  for all staff changes (FR-019). Nobody is deleted, only switched off.
- `order_progress`: a delivery day is today or later when it is set (FR-008, Egypt time); hours are
  `HH:MM`, both or neither, "from" before "to"; hours, carrier and note need a day; the note is up to
  500 characters; the courier's name (up to 100) and `https://` link only with `courier`.
- Moves: to the next stage or any earlier one; `placed` → `ready` only with nothing made to order;
  no move on a delivered or cancelled order (FR-001, FR-002). `production_started` never turns back.
- `consultation`: day and time from the backend's list when booked, and not in the past when moved;
  name 1 to 100, mobile valid (003 R6), note up to 1,000; at most `consultations_at_once` confirmed
  for one day and time (FR-026).
- `site_content`: every text in English and Arabic; every photo with a description in both; at least
  one hero slide; a new or changed link opens a page of the site or starts with `https://` (FR-029,
  FR-030, research R8).
- `return_request`: only for a delivered order; `changed_mind` within 14 days of the delivery and for
  pieces from stock only; the other reasons within 30 days (FR-033, FR-034; the team may start one
  later, by hand); a piece never in two open or settled returns beyond its quantity; explanation and
  answer up to 1,000 characters; `amount` by `contracts/money.md`.

## State changes

- **Order**: placed → in production → quality check → ready, back to any earlier one to correct a
  mistake; "Mark delivered" (003) and cancelling (003, 004) from any of them.
- **Staff member**: invited → active ↔ off. An invited person can be switched off, which ends the
  invitation.
- **Consultation**: waiting → confirmed | cancelled; confirmed → done | cancelled, or moved to
  another time and still confirmed.
- **Return request**: sent → accepted | declined; accepted → received → refunded. One started by the
  team begins as accepted.
