# Success criteria: feature 005 (T127)

**Checked**: 27 Dec 2026, on the branch `005-phase-8-polish`, before staging.
**Feature**: [spec.md](../spec.md), "Measurable Outcomes".

Each criterion with what shows it. "Browser test" means a Playwright spec in `apps/storefront/e2e/`;
those with a customer in them run in both languages. "Server test" means a spec in
`apps/backend/integration-tests/http/`, which runs against a real backend and database. Emails are read
in Mailpit. What needs a person, or the real email service, waits for Adel (T130, T131).

## Measured and tested

- [x] **SC-001** (where an order stands and who moved it last, within 10 seconds of opening it; the
  next stage in at most 2 presses):
  - Two presses: the button that names the next stage, then the confirmation. Browser: `stages.spec.ts`,
    "the workshop makes an order on a phone, and the customer follows it", three moves on a phone, 390 px
    wide.
  - The stage, and the timeline with who made each move and when, are at the top of the order's panel.
    Same spec: the timeline reads "Ready · … by Hany Adel" after each move.
  - The 10 seconds themselves are not timed by a test: they are a person's reading, for Adel to judge on
    staging (T131).
- [x] **SC-004** (each role gets exactly what its list allows; the Workshop never receives a customer's
  details or a price):
  - Server: `admin-access.spec.ts` asks the running backend for every address it has, and fails when one
    is on no list. Sales and the Workshop are refused all the rest, and nothing is changed.
  - Server: `admin-workshop.spec.ts`, "tells the Workshop nothing about the customer or money, in any
    answer".
  - Browser: `staff.spec.ts`, each role's own menu, and an address of another role typed by hand;
    "a role changed or an account switched off counts from the next click".
- [x] **SC-005** (every booking is in the back office before the thank-you; none confirmed into a full
  time):
  - Server: `store-consultations.spec.ts` (the answer comes once the booking is kept);
    `admin-consultations.spec.ts`, "gives the last place at a time to one of two confirmed at the same
    moment".
  - Browser: `consultations.spec.ts`, "a request that can't be sent is not thanked for, and WhatsApp is
    offered", and "two confirmed at the same moment for one place: one is, one is not".
- [x] **SC-007** (the homepage's pictures are the same as before it moved to the content page): the
  approved pictures of every section, in both languages at 375 and 1440 px, were not changed by this
  feature (`apps/storefront/e2e/__snapshots__/`, last changed in PR #22), and `home-part1.spec.ts` and
  `home-part2.spec.ts` still match them. The homepage's first photo, uploaded again in the back office, is
  painted within 2.5 s on a mid-range phone (`lcp.spec.ts`).
- [x] **SC-008** (a return never gives back more than was paid, and the order adds up to the pound):
  - Unit: `return-rules.unit.spec.ts` and `order-returns.unit.spec.ts`, the examples of
    `contracts/money.md` and their edges. Money code is held at 100% coverage in CI.
  - Server: `admin-returns.spec.ts`, the same examples through the real routes, a refund typed by the
    owner, one that Paymob refuses, and money that moved since the owner looked.
  - Server: `admin-orders-by-hand.spec.ts`, an order edited by the owner never keeps more off a piece than it
    costs, which would have made its return worth more than was paid.
  - Browser: `returns.spec.ts`, a whole return in both languages.
- [x] **SC-009** (a report equals the sum worked out by hand; a month of 1,000 orders in under 3 seconds):
  - Server: `admin-reports.spec.ts`, "gives every figure worked out by hand, in the page and in its
    file" and "never disagrees with the orders' own panels, to the pound".
  - Server: `admin-reports-speed.spec.ts`: 1,000 orders in the month among 4,000 in the shop; the test
    fails at 3 seconds.
- [x] **SC-010** (a delivery planned in under 1 minute; a day's sheet in 2 presses):
  - Browser: `deliveries.spec.ts` sets the day, hours, team and a note, typed at four letters a second,
    and fails at 1 minute from opening the order.
  - The sheet takes one press on the day's "Print", then the printer window's own. Same spec, "the
    Deliveries page has what is ready, the days in order, and one of them on paper".

## Waiting for staging and Adel

- [ ] **SC-002** (the customer can tell the step and the day from the order's page alone):
  - Tested: `stages.spec.ts` and `deliveries.spec.ts` read the steps and the day in both languages, and
    check with axe that the page passes and fits at 375, 768, 1440 and 2560 px.
  - Waits for Adel's review on their phone and their 2560 px screen (T131).
- [ ] **SC-003** (95% of the emails within 2 minutes, none twice):
  - Within 2 minutes: every browser test above waits at most that long for the email of its subject
    (`apps/storefront/e2e/mailpit.ts`).
  - None twice: `emails-stages.spec.ts`, `emails-delivery-day.spec.ts`, `emails-consultations.spec.ts` and
    `emails-returns.spec.ts` (server) count them, also when the email service was away and came back.
    `emails-order-placed.spec.ts` does so for an email that could not even be kept at first.
  - On staging and the live shop the time is Resend's, which waits for the domain (T149 of feature 003).
- [ ] **SC-006** (the owner changes the sale and the top bar in under 10 minutes without help; the site
  shows them within 5):
  - Tested: `homepage-content.spec.ts` changes the title in both languages, the last day, a photo and the
    top bar's line, and finds them on the site in both languages. The site reads them again every 5
    minutes, or sooner when set so, as in that test.
  - "Without help" waits for Adel to do it on staging (T130).
