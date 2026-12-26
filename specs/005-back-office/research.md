# Research: Back office (feature 005)

Phase 0 of `/speckit-plan`, 2026-12-26. Each item gives the decision, why, and what else was
weighed. Facts about Medusa were read from the installed 2.23.2 packages (`node_modules`), not from
memory; what the code of features 001 to 004 does was read in `apps/`. Data structures follow
`data-model.md` (D36–D43), approved by Adel on 26 Dec 2026.
Looks are picked by Adel from samples in each phase; nothing here settles a look.

## R1. Roles: a check of our own, not Medusa's roles module

- **Decision**: a small module `staff` (D36) and one check, `src/api/checks/staff.ts`, on the matcher
  `/admin*`, with no `methods`, so it runs after Medusa has checked who is signed in and before any
  route or body check (as 003's `closed` and 004's `useCasamiaPanel` already do). It reads the
  person's role on every request and compares method and address with one list,
  `src/lib/access.ts` (`contracts/access.md`). What is not on a role's list is refused (403
  `not_your_role`); a new route is therefore closed to Sales and Workshop until it is listed. An
  account that is off, or has no role, gets 401, which sends the dashboard to its sign-in page.
- **Why not Medusa's**: Medusa 2.23.2 ships a roles module (`@medusajs/rbac`) and an audit log
  (`@medusajs/audit`), but both are under the "Medusa Enterprise Edition License": they may be used
  only with a paid agreement. The rest used here (`medusa`, `framework`, `dashboard`, `auth`, `user`)
  is MIT. Neither module is registered, imported or copied.
- **Medusa's notifications list** (`/admin/notifications`) holds every email the shop sent, whole:
  customers' addresses, and the links for a new password. It is the Owner's only; otherwise Sales
  could open an Owner's link and take the account.
- **Secret API keys** are refused on `/admin`: nothing uses them, and a key has no person or role.
- **Alternatives**: the paid module (cost, constitution VI); the role in the user's own `metadata`
  (`POST /admin/users/me` lets any signed-in person write theirs, D36 B).

## R2. The menu shows only what a role has

- **Decision**: the dashboard (MIT) already hides menu items, pages and buttons by permission, when
  `GET /admin/modules` lists `rbac` and `GET /rbac/me/permissions` answers what the person may do. We
  answer both ourselves: a check on `/admin/modules` adds the key, and our own route
  `src/api/rbac/me/permissions/route.ts` answers the names for the person's role
  (`contracts/access.md`). Our own pages say which name they need with `permissions` in
  `defineRouteConfig`. On the server Medusa's own permission checks stay off (the module is not
  installed), so R1's check is the only one that protects anything; the menu is a convenience.
- **Tested** on 26 Dec 2026 in a browser against the dev back office, with the two answers faked in
  the browser: Sales saw Orders, Products, Inventory and Customers; `/app/promotions` answered
  "Access Denied"; Workshop had none of Medusa's pages. Our own pages, which declare no permission
  yet, still showed: phase 1 adds it to all seven.
- **Medusa's Users, Roles and Policies pages** are left out of everyone's names, the Owner's
  included: they would invite a person without a role. A "Team" page of ours replaces them, and
  `POST /admin/invites` and `DELETE /admin/users/:id` are closed.
- **Workshop's first page**: the dashboard opens the first of its own pages a person may see, and for
  Workshop that is their profile. A small widget on the profile page (`profile.details.before`) sends
  Workshop on to the workshop list.
- **On an update of Medusa**, a test reads the names the installed dashboard asks for and fails when
  one is on neither the Owner's list nor the left-out list.
- **Alternatives**: hiding items with styles (they come back with every update, and pages stay open);
  a separate small site for the team (a second thing to build, host and sign in to).

## R3. Invitations, passwords and wrong passwords

- **Decision**: Medusa's own invitations and new-password links, with Casamia's emails.
  - The Team page makes the invitation (`createInvitesWorkflow`) and our staff row together.
    `invite.created` and `invite.resent` send the email; its link opens the dashboard's own page
    `/app/invite?token=…`. The user module is listed with `valid_duration: 7 days` (FR-020).
    Accepting deletes the invitation, so the link works once.
  - The staff row becomes active on the person's first request: it is found by their user id or, the
    first time, by the email that was invited.
  - "Forgot password" is the dashboard's. `auth.password_reset` for a `user` sends the email. The
    link works once, and choosing a new password ends every older sign-in (Medusa checks this on each
    request). **The link lasts 15 minutes, fixed in Medusa**; the spec said 30, so FR-020 is corrected
    to 15 (approved by Adel with the data model, 26 Dec 2026).
  - Medusa lets the person who accepts type another email than the invited one. A check on
    `/admin/invites/accept` refuses it, so an account is always the address the owner invited.
  - Wrong passwords: a check on `/auth/user/emailpass`, with its own small counter
    (`lib/sign-in-pause.ts`, in the same Redis cache as the shop's limits). `lib/limits.ts` does not
    fit: its windows start on the clock, and here five in a row must start the 15 minutes. Each try is
    counted before Medusa looks at the password, under a short lock for that address, so several at
    once still count one by one; success clears it, and so does a new password. An address with no
    account counts and answers the same. Medusa also answers this way in for other kinds of person and
    by `GET`, which would pass the pause by: those addresses are closed (`contracts/access.md`).
  - A password is chosen first by someone invited: Medusa's register address takes any email from
    anybody, so ours asks for an invitation that still waits.
  - The first account of a new shop is made on the server (`medusa user`, as today). While no staff
    row exists, the person who signs in becomes Owner; that covers staging's present account, CI and
    a new installation, with no script to run.
- **Alternatives**: our own invitation tokens and pages (Medusa's are safe and there); locking the
  account until the owner opens it (a stranger could lock the owner out for good).

## R4. Stages and the delivery day: one row beside each order

- **Decision**: module `order_progress` (D37 A), one row per order, made while the order is placed:
  its stage, due day and delivery plan. Medusa stays the truth for delivered and cancelled, as in
  003. The row's `open` turns false on `delivery.created` and `order.canceled`, so the lists read
  only open rows, and they check Medusa's own status too before showing one.
- An order placed before this feature has no row and reads as "Placed"; its first move makes one.
- Every move runs under the order's lock (003 `underOrderLock`) and names the stage the person saw;
  if it changed meanwhile, the answer is `moved_meanwhile` with the present stage (Edge Cases).
- Emails: `order-in-production:<order id>` and `order-ready:<order id>` are the idempotency keys, so
  going back and forward never sends one twice (US1 scenario 5).
- **Alternatives**: `Order.metadata` (D37 B); Medusa's fulfilments as stages (they take the stock out
  and mean "packed" and "shipped", not "in production"; partial ones would come back).

## R5. What the customer was told is kept on the order

- **Found**: an order does not keep whether a piece was made to order. 003 works it out from today's
  stock right after placing (`order-view.ts`, `leadTimes`), so the answer drifts once stock changes.
  Returns (FR-034), the due day and the workshop's list all need it as it was.
- **Decision**: placing writes `made_to_order` and `lead_time_weeks` on each line (D39), by the same
  rule the bag shows (`madeToOrder`, 003). Cash on delivery and online orders share this step. Lines
  placed before go by the old way.
- The lines' lead time also gives the checkout's "arrive together, in about N weeks" (FR-011).

## R6. Who did what

- **Decision**: one small log, `team_change` (D38 A), written in the same workflow as each change
  (stage, delivery day, consultation, return, content, staff, settings). It is the order's timeline
  too. Payments and refunds keep who made them already (004). A person switched off is still named, as
  Medusa only soft-deletes users and ours are never deleted.
- **Alternatives**: Medusa's audit log (paid, R1); "last changed by" on each record (D38 B).

## R7. Consultations

- **Decision**: module `consultation` (D40). The drawer sends to the storefront's own handler, which
  calls `POST /store/consultations`, as the newsletter does. The thank-you shows only on its answer.
  - `GET /store/consultations/times` answers the next 14 days with their five times, each open or
    full. The drawer asks when it opens. If the back office is down a booking could not be kept
    anyway, so the drawer says so and offers WhatsApp.
  - Confirming, moving or adding takes the lock of that day and time, counts the confirmed ones and
    compares with `consultations_at_once`, so two confirmed at once can't pass the number (SC-005).
  - The days (14) and times (five) move from the storefront's `lib/dates.ts` to the backend
    (constitution I): the drawer draws what the backend answers. They stay in the code
    (`docs/content-model.md`).
  - Limit: 10 an hour from one internet address, as for the newsletter.
- **Alternatives**: a booking service such as Cal.com or Calendly (another account, its own look, and
  customers' phones outside Casamia); a calendar package for the back office page (a week and a month
  of at most five times a day is a small grid).

## R8. Homepage content

- **Decision**: module `site_content` (D41 A): one row per part of the page, its value checked by the
  same schema the site uses. The schema and today's words and photos move from
  `apps/storefront/src/content/` to a shared package, `packages/site-content`; the sections and
  `contentSource` keep their shape, so no section changes (feature 001 prepared this).
  - A part without a row answers today's starting content, so the page opens filled in and nothing
    changes on the site the day it is switched on (FR-032, SC-007). Saving one part writes one row.
  - The storefront reads it with the catalogue's saved copy (`createSavedCopy`): read again in the
    background within `CATALOG_CACHE_SECONDS` (5 minutes), and the last good copy while the back
    office is down (FR-031). If the storefront itself restarts while the back office is down, it uses
    the starting content without the sale, so an old sale never comes back.
  - A link inside the site is checked by opening it on the site (it must answer 200), so there is no
    list of pages to keep up to date; a link elsewhere must start with `https://`. Only a new or
    changed link is checked: the help links answer 404 until feature 006 builds their pages, and
    must not stop the owner from saving another one.
  - Photos go through Medusa's file module (R2), as product photos do. The schema accepts a site path
    or the shop's own photo address, and refuses one below the size its place needs. `next/image`
    already serves that address.
  - Saving sends the version that was read; if someone saved meanwhile, `changed_meanwhile`.
- **Alternatives**: a headless CMS (another service, constitution VI); one row holding the whole page
  (two owners editing different parts would clash).

## R9. Returns: requests of our own, refunds by feature 004

- **Decision**: module `return_request` (D42 A), answered by the team like cancellation requests
  (003), and refunded with 004's `order_refund` under a new reason, `returned` (D42).
  - **The return lowers what the order costs, not its refund.** When the Owner settles it, the order's
    costs fall by the return's amount, and what the customer has then paid too much is refunded. On an
    order not paid in full, the return first lowers what is still to pay: with 3,000 paid of 10,000, a
    returned 5,000 piece leaves 2,000 to pay and sends nothing back. Lowering the costs by the refund
    alone would ask that customer for 7,000 (`contracts/money.md`).
  - The refund is money owed back, so 004's rules already let it go by bank transfer for money paid by
    hand, and a refund Paymob refuses shows as owed back until it is tried again.
  - The split is 004's: online payments first, newest first, up to what each can still send back, and
    the rest by bank transfer. A "seven" payment goes back whole or not at all (004 R10), so a part of
    one goes by bank transfer.
  - Stock goes up only when the team says a piece can be sold again, for pieces sold from stock, with
    Medusa's own inventory adjustment at the Workshop.
- **Alternatives**: Medusa's returns (D42 B): they need a return shipping option, work out their own
  refund from the order's balance and pay it through buttons 004 closed, and have no "sent, waiting
  for the team" step. Medusa's return, exchange and claim routes are closed for everyone.

## R10. What a cancelled order may keep now follows its stage

- **Decision**: 004's `keptAllowed` (30% of the total at most) also takes whether production has
  started: nothing before, 30% from "In production" on, and nothing for an order with no piece made to
  order (`docs/decisions.md`, Orders and money 11; Edge Cases). Money code, 100% tested.

## R11. Reports

- **Decision**: worked out on request from orders, payments, refunds and returns, nothing stored. It
  reads only the fields it needs, in pages, through Medusa's query, and adds up with 004's money code
  so that a report and an order never disagree. Measured with 1,000 orders in the phase (SC-009: under
  3 seconds). If that is too slow, the same figures come from one read-only SQL query; that is decided
  on the measurement.
- **Measured in phase 7**: Medusa's query takes about 2 ms an order, 2 s for 1,000 before anything is
  added up, and can't look for a payment by its day. So one read-only SQL query chooses the orders and
  reads what a report needs of them (`report-orders.ts`), and the code of the order's own page adds it up
  (`reports.ts`): the query works out no figure. A month of 2,000 orders in a shop of 28,000 takes about
  1 s, a year of 9,500 about 3 s. Postgres's JIT is off for this query: it added 5 to 8 s.
- The file is CSV with a byte-order mark, which Excel needs to show Arabic, like the newsletter's.
- **Alternatives**: an analytics tool (visits and funnels come in 006, not money); a nightly summary
  table (wrong until the night, and one more thing to keep right).

## R12. Printing, phones and testing

- **The day's sheet** is a page of the back office with a print style; the browser prints or saves it
  as PDF. No PDF package.
- **On a phone**: the dashboard's own frame works at 390 px; our workshop, stage and delivery parts
  are laid out for it and checked by Playwright (FR-046).
- **Tests**: as in 004. New in 005: a table-driven test of every admin route against every role, built
  from the routes Medusa and we really register, so a route added later without a decision fails
  (SC-004); and Playwright signed in as each role.
