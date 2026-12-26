# Quickstart: check feature 005, phase by phase

Builds on `specs/004-paymob-payments/quickstart.md` (dev databases, Mailpit, the Paymob stand-in, the
`.env` files, the seed, the review site on :3200). Each phase ends with these green, as in 004:

```
pnpm lint && pnpm typecheck
pnpm --filter @casamia/backend test       # unit + integration, coverage ≥ 99%, money code 100%
pnpm --filter @casamia/storefront test    # Vitest, coverage ≥ 99%, money display 100%
SITE_URL=http://localhost:3200 pnpm --filter @casamia/storefront build
pnpm --filter @casamia/storefront test:e2e    # with 004's environment
```

Phases 1 to 6 add tables or fields: after pulling one, run
`pnpm --filter @casamia/backend exec medusa db:migrate` with the SMTP settings (003's quickstart).
Amounts are `contracts/money.md`'s examples; who may do what is `contracts/access.md`.

## Phase 1: staff accounts and roles

1. Sign in with the present account: it is Owner, and every page is there but Medusa's own Users page.
2. Team: add Salma as Sales and Hany as Workshop. Mailpit has two invitations. Open Salma's, choose
   a password: signed in. Open the link again: it no longer works.
3. As Salma: Orders, Products, Inventory, Customers and Reviews. A product can only be read; its stock
   can be changed. On a paid order, "The owner does this" stands where Refund and Remove would be.
   Type `/app/promotions` and `/app/delivery-fees`: refused.
4. As Hany: his own profile and nothing else (the workshop's list comes in phase 2).
5. With Salma signed in, change her to Workshop: her next press already follows it. Switch her off:
   her next press leads to the sign-in page. Switch her on again.
6. Try to switch off or change the only Owner: refused.
7. "Forgot password" for a real and an unknown address: the same answer; one email; its link works once.
8. Five wrong passwords for Salma: the sixth try, right this time, is refused. A new password by email
   opens it at once. The same five tries for an unknown address answer the same.
9. The access test (SC-004): every admin route, as each role, green.

## Phase 2: stages

1. Order the Nile sofa in English and a throw with it. Checkout says both arrive together, in about
   how many weeks. The panel shows Placed and the due day; the Workshop list shows the order.
2. As Hany: In production → the order page says so; one email. Quality check → the page still says In
   production; no email. Ready → the page says Ready; one email. In Arabic, the same.
3. Move it back to In production and forward again: the timeline has every move and who made it; no
   more emails.
4. An order with cushions from stock only: straight to Ready; never on the workshop's list.
5. With a cancellation request waiting, start production: refused. With a payment asked for and
   unpaid: Hany is sent to Sales; Salma sees the amount and can go on.
6. Two windows on one order: move it in the first, then in the second: "This order has moved".
7. Cancel a paid order never in production: nothing can be kept. One in production: up to 30%.
8. The workshop's list and a move at 390 px. The orders by stage, and late ones, above the orders list.

## Phase 3: deliveries

1. Set a day, 10:00 to 14:00, Casamia's team and a note: one email; the order page shows the day and
   hours, not the note. Change the note: no email. Change the hours: one more.
2. A courier with a name and link: both on the order page.
3. The Deliveries page: ready with no day, days passed, coming days. Print one: number, name, mobile,
   address, landmark, pieces, note, amount to collect.
4. Cancel an order with a day: it leaves the page.

## Phase 4: consultations

1. Book from the site in English with an email and in Arabic without: the thank-you; the team's email
   for both, the visitor's for the first.
2. Confirm one with a changed time and an address: the visitor's email; WhatsApp's ready message.
3. Set 1 at the same time: the confirmed time shows as full in the drawer. Set 2: open again until a
   second is confirmed. With the drawer open on the last place, confirm another: sending says the time
   was just taken and keeps the rest.
4. Two confirmed at the same moment for one place: one is refused.
5. Stop the backend and send: no thank-you, everything typed stays, WhatsApp is offered.
6. Add one by hand; move, cancel and finish others; the week and the month show them.

## Phase 5: homepage content

1. Before anything is saved, compare the homepage's pictures with those from before (SC-007).
2. Change the sale's photos, title, end day and the top bar's line in both languages, timed (SC-006).
   They show within 5 minutes.
3. Leave out an Arabic line, a photo's description, or link to a page that doesn't exist: nothing is
   saved, and the page names it.
4. Empty Instagram, the address and the sale: the page around them still looks right.
5. Two windows: save in one, then the other: told that it changed, with the new version.
6. Stop the backend: the homepage stays. Restart the storefront with it stopped: the starting words,
   without the sale.

## Phase 6: returns

1. Examples 21 to 31 on delivered orders paid in each way: what the page offers, what the Owner is
   offered, what goes back, what the order then costs.
2. A made-to-order sofa: only "Faulty or damaged" and "Not what I ordered". An order delivered 15 days
   ago: the same for its throw. After 30 days: WhatsApp.
3. Decline one with a reason: email and order page. Accept another, record it as received and fit to
   sell: the stock goes up; the refund's due day shows.
4. As Salma: everything but sending the refund.
5. Product pages and checkout say what can be returned, in both languages.

## Phase 7: reports

1. A known set of orders, payments, refunds and returns: every figure by hand, for this month, last
   month and a period.
2. Download it and open it in a spreadsheet: the same figures, readable Arabic.
3. With 1,000 orders in a month: under 3 seconds.

## Phase 8: polish and staging

Accessibility and keyboard on every new page, the emails in both languages on a phone, the speed
checks, then staging on Adel's word, with an account for each role, and Adel's review on their phone
and 2560 px screen (SC-002).
