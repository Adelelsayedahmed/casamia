# Success criteria: feature 006 (T071)

**Checked**: 1 Jan 2027, on the branch `006-phase-7-whole-shop`, before staging.
**Feature**: [spec.md](../spec.md), "Measurable Outcomes".

Each criterion with what shows it. "Browser test" means a Playwright spec in `apps/storefront/e2e/`; those a customer
meets run in both languages. "Server test" means a spec in `apps/backend/integration-tests/http/`, against a real
backend and database. "Deploy test" means a spec in `deploy/tests/`, against the built images. What needs a person, a
real account or the domain waits for Adel, and is said so.

## Measured and tested

- [x] **SC-001** (the returns rules in 1 press from any page; no link leads to "coming soon"):
  - Browser: `help.spec.ts`, "the footer opens /help/returns" and its eight sisters; the footer is on every page.
    "no link of the footer leads to coming soon".
  - The emails' links: unit tests of `apps/backend/src/emails/`.
- [x] **SC-003** (every order's email has the seller's details, the return days and the warranty; the back office shows the
  wording that applied):
  - Server: `order-terms.spec.ts`, eight tests, among them two first orders at the same moment, and the words of
    that day after the page changed.
  - Unit: `good-to-know.unit.spec.tsx`, `order-placed.unit.spec.tsx`. Browser: `checkout.spec.ts` reads the email.
- [x] **SC-004** (without a yes, nothing goes to Google or Meta and no cookie of theirs exists):
  - Browser: `measuring.spec.ts`, "before the answer, and after a no, nothing is sent or stored"; "each yes alone is for
    its own service, and taken back it stops at once"; "a no given in one tab holds in the others".
- [x] **SC-005** (an order with a yes is counted exactly once, with its total and nothing personal):
  - Browser: `measuring.spec.ts`, "an order to pay on delivery is counted once, and its page is silent" and "an order
    paid online is counted once, without what Paymob put in the address".
  - With the real accounts, still for Adel: `deploy/README.md`, "Measuring (Adel)".
- [x] **SC-006** (every kind of public page has a photo, a title and a line when shared; no error in Google's test):
  - Browser: `sharing.spec.ts` reads each page as WhatsApp and Google do, and compares the price, the delivery fee and
    the days of return with what the page shows.
  - Google's own test needs a public address: a step of "Opening the shop".
- [x] **SC-007** (the launch check finds 100% of the planted faults, and none on a ready shop):
  - Server: `launch-check.spec.ts`, "finds nothing in a shop that is ready", "finds everything in the trial shop", "finds
    each fault of the settings", "finds each fault of what the owner entered".
  - Deploy: `commands.test.ts`, the same command on the running stack.
- [x] **SC-008** (after the clearing nothing of the trial is left, and what is real is unchanged):
  - Server: `clear-trial.spec.ts`, "leaves the shop as it was without the trial, to the last row". "knows every table of
    the database, each on one list" fails when a table is added and not thought of.
  - Deploy: `commands.test.ts`, "makes a backup, clears it all, and opens the shop again" and "can be undone with that
    backup".
- [x] **SC-009** (every kind of public page shows its main content in under 2.5 s on a mid-range phone, with the notice
  open and with measuring on, and has no serious accessibility problem):
  - Browser: `lcp.spec.ts` on all 28 kinds of page, both languages, notice open and measuring on: 0.7 to 2.2 s on
    1 Jan 2027, the sale page the slowest. It fails when a photo of the page didn't load.
  - Browser: `every-page.spec.ts` (axe at 375 and 1440 px, nothing cut off at 320 px or with text at 200%) and
    `keyboard-purchase.spec.ts` (an order from the homepage with the keyboard only).
- [x] **SC-011** (a person's copy holds 100% of it; after erasing, their name, email and mobile are found 0 times):
  - Server: `person.spec.ts`, "gives one copy with all of it, and nothing of anyone else" and "forgets them: no name,
    email, mobile or word of theirs is in any table", which searches every column of every table.
  - Server: `person-others.spec.ts`: never while money may still come; someone else's orders and notes stay theirs.
  - Deploy: `commands.test.ts`, both commands as they are typed on the server.

## Still open

- [ ] **SC-002** (a sentence of a policy changed in both languages in under 3 minutes without help): the change and its
  showing on the site are tested (`admin-pages.spec.ts`). The 3 minutes without help are a person's, for Adel to try.
- [ ] **SC-010** (a trial server moved to its new address in under 1 hour of work): each step is written in
  `deploy/README.md`, "Opening the shop", and the old addresses and the photos' move are tested on the built images
  (`old-address.test.ts`, `commands.test.ts`). The hour itself is known once it is done with the domain.
