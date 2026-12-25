# Feature Specification: Payments with Paymob

**Feature Branch**: `004-paymob-payments` (its phases, each on its own branch and pull request, are
set in the plan, as for features 001 to 003)

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Feature 004", Paymob payments as listed in `docs/phases.md` ("After
feature 001": 004 Paymob payments, with the "Request payment" button for cash-on-delivery orders)
and set out in `docs/decisions.md` (Orders and money, Payments display, Still open) and
`docs/tech-spec.md` (Payments with Paymob).

This feature lets customers pay online and lets the team handle every payment on the order. At
checkout a shopper picks "Pay online" beside "Cash on delivery" and pays the full price on Paymob's
own page by card, Apple Pay, mobile wallet or installments (valU, souhoola, seven). On a
cash-on-delivery order the team can ask for a payment first (30% by default) with "Request payment":
the customer gets a link and pays online, or pays at the showroom. The team records payments taken
by hand (at the showroom, on delivery), refunds online payments back through Paymob, and settles
what is kept and returned when a paid order is cancelled. Every payment and refund sits on its
order, under one order number, and only Paymob (its verified notice, or its answer when the shop
asks it about a payment) or the team's own record marks money as paid.

Feature 003 built the bag, checkout with cash on delivery, the order page, the back office's order
panel and the order emails; this feature adds to them in the same places. Nothing launches between
the features (launch is feature 006).

## Clarifications

### Session 2026-12-24

- Q: Does an order paid online exist before its payment goes through? → A: No. The order is placed
  only once Paymob confirms the payment; a declined or abandoned payment leaves no order, and the
  shopper is back at checkout with the bag and details kept, to try again or choose cash on
  delivery (Adel, option A, https://claude.ai/artifact/33xnYFn1a9zRCxhuBHRjZK).
- Q: When the team presses "Request payment" on a cash-on-delivery order, how should the customer
  get the link to pay? → A: By email, sent by itself, and by the team's own WhatsApp: "Send on
  WhatsApp" opens the team's WhatsApp with the message and link ready, in the order's language, to
  the order's mobile, and the team presses Send; "Copy link" too. Automatic WhatsApp waits for the
  Meta account (Adel, option A, https://claude.ai/artifact/SfLyrWu68SbEuovxYcQAYz).
- Approved with the plan's data model (Adel, 24 Dec 2026,
  https://claude.ai/artifact/EruRyVdBqBBsXi6T4mVSBq): the bag and its pieces and code are held
  while the shopper pays, so nothing runs out meanwhile (D33 A); money given back as goodwill lowers
  what the order costs (SC-004); a payment started before its link ended counts towards the order,
  and only money beyond what the order costs is flagged (FR-012).
- Q: When Paymob's notice of a payment never reaches the shop, what confirms it? → A: Paymob's own
  answer when the shop asks it, with its secret key, counts like the notice: the order is placed
  about 20 seconds after the shopper comes back, or within 5 minutes if they closed the page (Adel,
  option B, https://claude.ai/artifact/PnZmQZrtLZr6cn5Lf9pRYY; constitution 2.1.0) (FR-010).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A shopper pays online at checkout (Priority: P1)

Mona fills her bag with the Nile sofa (EGP 68,000), goes to checkout, enters her Alexandria address
(delivery EGP 1,500) and picks "Pay online" instead of "Cash on delivery". She presses "Place order
and pay", is taken to Paymob's secure page, and pays EGP 69,500 by card (or Apple Pay, a mobile
wallet, or installments with valU, souhoola or seven). Once Paymob confirms the payment, the order
is placed, paid in full: she comes back to Casamia's confirmation, which says the order is paid, the
order is in the back office as paid online with the payment on it, and Mona gets the "Order placed"
email saying it is paid. Had her card been declined, no order would exist: she would be back at
checkout with her bag and details, to try again or choose cash on delivery.

**Why this priority**: Paying online is what this feature exists for, and many customers expect it
for a large purchase (installments especially).

**Independent Test**: In Paymob's test mode, place an order with "Pay online", pay with a test card,
and check the confirmation, the order's payment in the back office and the email. Repeat with a
declined test card and with a shopper who closes Paymob's page.

**Acceptance Scenarios**:

1. **Given** a bag and a filled checkout, **When** the shopper picks "Pay online", **Then** the
   checkout shows the ways to pay online (cards, Apple Pay, wallets, installments) and the button
   says it will take them to pay; "Cash on delivery" stays available with its note.
2. **Given** "Pay online" is picked, **When** the shopper places the order, **Then** every price,
   code, fee and piece is checked first as in feature 003, and the shopper is taken to Paymob's
   page for exactly the checkout's total.
3. **Given** the shopper paid on Paymob, **When** Paymob's verified notice of the payment arrives,
   **Then** the order is placed, paid online in full, with the payment (amount, way, date and
   Paymob's reference) on it, and the "Order placed" emails go out, saying it is paid.
4. **Given** the shopper comes back from Paymob before Paymob's notice has arrived, **When** the
   return page opens, **Then** it says the payment is being confirmed and shows the placed order by
   itself once the notice arrives; the return page alone never places or marks anything paid. If
   the shopper closes it, the order is still placed and emailed when the notice arrives.
5. **Given** the payment is declined or the shopper leaves Paymob's page, **When** they come back,
   **Then** no order exists: they are back at checkout with a message that the payment didn't go
   through, the bag and details as they left them, to try again or choose cash on delivery; no
   email goes out, and no code use or stock is taken.
6. **Given** the same payment notice arrives twice, **When** it is handled, **Then** the order holds
   one payment, and the customer gets one email.

---

### User Story 2 - The team asks for a payment on a cash-on-delivery order (Priority: P1)

Karim orders a custom-size sofa (EGP 83,658) to Alexandria (EGP 1,500), cash on delivery. The team
calls him and decides a payment is needed before the workshop starts. On the order, they press
"Request payment": the amount is 30% of the total, EGP 25,547, and they can change it for this order.
Karim gets an email with a link, and the team also sends it to him from their own WhatsApp with
"Send on WhatsApp". He pays on Paymob's page. The order shows EGP 25,547 paid and EGP
59,611 still to pay on delivery, and the team sees the request as paid. If he prefers, he pays at
the showroom instead and the team records it.

**Why this priority**: It is the only way the team can secure a custom or large cash-on-delivery
order before making it (`docs/decisions.md`, Orders and money 1 and 3).

**Independent Test**: On a cash-on-delivery order, request a payment, open the link from the email,
pay in test mode, and check the order, its page and the emails; then request again on another order,
let the link expire and send it again.

**Acceptance Scenarios**:

1. **Given** a cash-on-delivery order with money still to pay, **When** the team opens "Request
   payment", **Then** the amount offered is the store's default share (30%) of the order's total,
   rounded to the pound, never more than what is still to pay, and the team can change it for this
   order to any whole amount from EGP 1 up to what is still to pay.
2. **Given** the team sends the request, **When** it is created, **Then** the order stores the
   amount asked for, the customer gets an email in the order's language with the amount and a link
   to pay, and the order page shows the payment asked for with a "Pay now" button.
3. **Given** a request is waiting, **When** the team presses "Send on WhatsApp", **Then** the team's
   own WhatsApp (the app or WhatsApp Web) opens a chat with the order's mobile, with a message in the
   order's language holding the amount, the link and until when it works, ready for the team to
   send; "Copy link" copies the link alone.
4. **Given** the customer pays through the link, **When** Paymob's verified notice arrives,
   **Then** the payment is on the order, the request shows as paid, what is still to pay goes down,
   and the customer and the team are told by email.
5. **Given** a request is unpaid when its link expires (7 days to start), **When** the customer
   opens the link, **Then** it says the link has ended and how to reach the team, and the team can
   send a new link for the same amount or a changed one.
6. **Given** a request is waiting, **When** the team records that the customer paid it at the
   showroom, **Then** the request shows as paid that way and its online link stops working.
7. **Given** an order paid online in full or with nothing left to pay, **When** the team opens the
   order, **Then** "Request payment" is not offered.

---

### User Story 3 - The team records payments taken by hand (Priority: P1)

At the showroom, Nadia pays EGP 10,000 in cash towards her order, and later pays the rest by the
showroom's card machine. On delivery of another order, the driver collects the cash. The team
records each payment on its order: how it was paid, the amount and the date. The order always shows
what is paid and what is still to pay, and closes as paid when nothing is left.

**Why this priority**: Feature 003 records only the full cash on delivery; the team also takes money
at the showroom, in part or in full (`docs/decisions.md`, Orders and money 4, Still open).

**Independent Test**: On one order, record a part payment in cash at the showroom, then the rest by
card machine; on another, mark it delivered with the cash collected; check each order's page,
panel and emails.

**Acceptance Scenarios**:

1. **Given** an order with money still to pay, **When** the team records a payment, **Then** they
   choose how it was paid (cash at the showroom, card machine at the showroom, cash on delivery,
   bank transfer), the amount (EGP 1 up to what is still to pay) and the date, with an optional
   note, and the order shows it at once.
2. **Given** several payments, **When** anyone looks at the order (back office or order page),
   **Then** it lists each payment and shows the total paid and what is still to pay.
3. **Given** the team marks an order delivered, **When** money is still to pay, **Then** they record
   the cash collected for it in the same step, as in feature 003, and the order is then paid.
4. **Given** a payment was recorded by mistake, **When** the team removes it, **Then** it no longer
   counts, the order keeps a note of who removed it and when, and online payments can never be
   removed this way.

---

### User Story 4 - The team refunds and settles a cancelled paid order (Priority: P2)

Mona's order was paid online in full. She asks to cancel before the workshop starts; the team
accepts and refunds the whole amount, which goes back to her card through Paymob. Another customer
asks to cancel after production started; the team keeps 30% to cover the work and refunds the rest.
A customer who paid cash at the showroom is refunded by bank transfer, which the team records once
sent.

**Why this priority**: Refunds are rarer than payments, but a cancelled paid order must end with the
money settled and the customer told what comes back (`docs/decisions.md`, Orders and money 11;
Still open, the feature 003 review finding).

**Independent Test**: Cancel a test order paid online with a full refund and another with 30% kept;
cancel a showroom-paid order and record its bank transfer; check the refunds in Paymob's test mode,
the order, its page and the emails.

**Acceptance Scenarios**:

1. **Given** a cancellation request on an order with money paid, **When** the team accepts it,
   **Then** they set the amount kept (nothing by default; at most 30% of the order's total and never
   more than was paid) and the rest is to be refunded, before the order is cancelled.
2. **Given** a refund of money paid online, **When** the order is cancelled, **Then** that part is
   refunded through Paymob to the same card or wallet, and the order records the refund when
   Paymob confirms it.
3. **Given** a refund of money paid by hand, **When** the order is cancelled, **Then** that part
   shows as "to refund by bank transfer" until the team records the transfer as sent.
4. **Given** an order paid online and not cancelled, **When** the team refunds part of it (a
   changed order, a goodwill amount), **Then** they can refund any amount up to what was paid
   online, and the order shows it.
5. **Given** any refund, **When** it is recorded, **Then** the customer gets an email saying how
   much comes back and how, and the order page shows it.
6. **Given** a cancelled order with nothing paid, **When** it is cancelled, **Then** no refund step
   appears and nothing is recorded as refunded.

---

### User Story 5 - The customer sees what they paid and what is left (Priority: P2)

On her order's page Mona sees "Paid online · EGP 69,500" with the date. Karim sees the payment the
team asked for with "Pay now", then, once paid, the payment and the EGP 59,611 still to pay on
delivery. A cancelled order shows what was refunded and how.

**Why this priority**: The order page is the customer's one place to follow the order; payments
must be as clear there as the pieces.

**Independent Test**: Open the order pages of orders paid online, partly paid, with a payment asked
for, and refunded, in English and Arabic at phone and desktop widths.

**Acceptance Scenarios**:

1. **Given** any order, **When** its page opens, **Then** it shows each payment (way, amount,
   date), each refund, the total paid and what is still to pay, in the page's language.
2. **Given** a payment asked for and unpaid, **When** the page opens, **Then** it shows the amount,
   until when the link works, and "Pay now"; once the link has ended it says to contact the team.
3. **Given** an order paid in full, **When** the page opens, **Then** it says nothing is left to pay.

---

### Edge Cases

- **Paymob is down or answers with an error** when the shopper places an order to pay online: no
  money is taken, the page says online payment is not available right now and offers cash on
  delivery, and the bag is kept.
- **The bag changes while the shopper is on Paymob's page** (another tab adds a piece): the order is
  placed exactly as it stood when the shopper pressed "Place order and pay", at the amount paid;
  the later change is not part of it.
- **Nothing runs out while the shopper is on Paymob's page**: from "Place order and pay" until
  Paymob answers (at most 30 minutes), the bag can't be changed and its pieces and its code's use
  are set aside for it, so the last one-of-a-kind piece or a code's last use can't go to someone
  else meanwhile; if the payment doesn't go through, they are given back and the bag is open again.
- **A payment arrives for an order that was cancelled, or beyond what the order costs** (paid
  twice): it is recorded on its order and flagged for the team to refund; it never reopens the
  order by itself. A payment started before its link ended, and paid after, counts towards the
  order like any other.
- **A customer pays twice** (two tabs, a link opened twice): both payments are recorded on the order;
  the second shows as overpaid and the team is told, to refund it.
- **A notice that does not come from Paymob**, or whose amount, currency or order does not match: it
  is refused and logged, and nothing changes.
- **A payment notice arrives late** (hours after paying): it still places the order and sends the
  emails; until then the return page says the payment is being confirmed. If the shopper ordered
  the same bag another way meanwhile (paid again, or cash on delivery), the late payment is
  recorded on that order as overpaid and the team is told, to refund it.
- **The amount asked for is changed** while a link is waiting: the old link stops working and a new
  one is sent.
- **A refund through Paymob fails**: the back office shows the refund as failed with Paymob's
  reason, and the team can try again or refund by bank transfer; the customer's order page shows it
  as on its way until it is sent.
- **A code or a free-delivery offer** applies exactly as in feature 003; the amount paid online is
  the total after them.
- **Installments**: the customer pays the full price through the installment company on Paymob's
  page; for Casamia it is a payment of the full amount like any other.
- **Rounding**: an amount the team asks for is rounded to the pound when worked out (EGP 85,158 ×
  30% = 25,547.40 → EGP 25,547), and that rounded amount is shown and charged.

## Requirements *(mandatory)*

### Functional Requirements

**Paying online at checkout**

- **FR-001**: Checkout MUST offer "Pay online" beside "Cash on delivery" for every bag that can be
  ordered (every product, every governorate with a fee), with the ways to pay that Casamia's
  Paymob account offers (cards, Apple Pay, mobile wallets, installments with valU, souhoola and
  seven).
- **FR-002**: Placing an order to pay online MUST first make every check feature 003 makes (prices,
  code, fee, availability) and MUST send the shopper to Paymob's page for exactly the checkout's
  total, in EGP.
- **FR-003**: No card or wallet detail MUST ever be entered on, sent to or stored by Casamia's site
  or back office; all of it happens on Paymob's page.
- **FR-004**: An order paid online MUST be placed only when its payment is confirmed (FR-010), paid
  online in full, with the payment on it and its emails sent, whether or not the shopper is still
  on the return page.
- **FR-005**: A declined, abandoned or failed online payment MUST NOT place an order, mark anything
  paid, send an email, use a code or take stock; the shopper MUST come back to checkout with the
  bag and details kept and a message, to try again or choose cash on delivery.
- **FR-006**: Placing an order to pay online MUST create at most one order and one payment, even when
  the shopper presses twice, goes back, or opens Paymob's page in two tabs.

**Asking for a payment (cash-on-delivery orders)**

- **FR-007**: The team MUST be able to "Request payment" on a cash-on-delivery order with money
  still to pay. The amount offered MUST be the store's default share (30% to start, a store setting)
  of the order's total, rounded to the pound, capped at what is still to pay; the team MUST be able
  to change it for the order to any whole amount from EGP 1 up to what is still to pay. The order
  MUST store the amount asked for.
- **FR-008**: A request MUST send the customer an email, in the order's language, with the amount
  and a link to pay it on Paymob's page, and MUST show on the order page with "Pay now". While it
  waits, the order panel MUST offer "Send on WhatsApp", which opens the team's own WhatsApp with a
  ready message (the amount, the link and until when it works, in the order's language) to the
  order's mobile, and "Copy link"; nothing is sent on WhatsApp without the team. The link
  MUST stop working after 7 days (to start) unpaid, when the request is paid in any way, when it is
  replaced, or when the order is cancelled; the team MUST be able to send a new link.
- **FR-009**: While a request is unpaid, the order MUST show it as waiting for that payment, in the
  back office and on the order page.

**Confirming payments**

- **FR-010**: Money paid online MUST count as paid ONLY when Paymob confirms it: its notice,
  verified as coming from Paymob, or, when the notice is lost, Paymob's own answer when the shop
  asks it about the payment; in both cases for the right order, amount and currency. The page the
  customer comes back to MUST NOT mark anything paid.
- **FR-011**: Each Paymob payment MUST be recorded once, however many times its notice arrives.
- **FR-012**: A payment for a cancelled order, or beyond what the order costs, MUST be recorded and
  flagged to the team for a refund; it MUST NOT reopen or change the order's
  status by itself.

**Payments the team records**

- **FR-013**: The team MUST be able to record a payment on an order with its way (cash at the
  showroom, card machine at the showroom, cash on delivery, bank transfer), amount (EGP 1 up to what
  is still to pay), date and an optional note; several payments per order.
- **FR-014**: Marking an order delivered MUST keep feature 003's step of recording the cash
  collected for what is still to pay.
- **FR-015**: The team MUST be able to remove a payment it recorded by mistake; the order MUST keep
  who removed it and when. Payments confirmed by Paymob MUST NOT be removable.
- **FR-016**: Every order MUST keep each payment and refund, the total paid and what is still to
  pay, and an order with nothing left to pay MUST count as paid; the order page (FR-024) and the
  back office (FR-025) show them.

**Refunds and cancelled paid orders**

- **FR-017**: Accepting a cancellation of an order with money paid MUST ask the team for the amount
  kept (nothing by default; at most 30% of the order's total and never more than was paid less
  refunds,
  `docs/decisions.md` Orders and money 11) and refund the rest; nothing MUST be refunded or kept
  without the team.
- **FR-018**: Money paid online MUST be refunded through Paymob to the same card or wallet, and
  recorded as refunded when Paymob confirms it; a failed refund MUST show its reason and be possible
  to try again.
- **FR-019**: Money paid by hand MUST show as "to refund by bank transfer" until the team records the
  transfer as sent.
- **FR-020**: The team MUST be able to refund part of an online payment on an order that is not
  cancelled, up to what was paid online.
- **FR-021**: Cancelling an order MUST NOT record a refund that the team did not make (feature 003
  review: the back office recorded a full refund by itself when a paid order was cancelled).

**Messages**

- **FR-022**: The customer MUST get an email, in the order's language, with the order number and the
  link to its page: when a payment is asked for (with the link to pay), when a payment is received
  (online or recorded), and when a refund is made or sent. "Order placed" for an order paid online
  MUST say it is paid.
- **FR-023**: The team MUST be told by email, at the address set in feature 003, when an asked-for
  payment is paid online and when a payment is flagged for refund (FR-012).

**The order page and the back office**

- **FR-024**: The order page MUST show the payments, refunds, total paid and what is still to pay
  (User Story 5), and "Pay now" while a request's link works.
- **FR-025**: The back office's order panel MUST show the same, with "Request payment" (and, while a
  request waits, "Send on WhatsApp" and "Copy link"), "Record payment", "Refund" and the refund step
  of accepting a cancellation.
- **FR-026**: The default share asked for (30%) and how long a payment link works (7 days) MUST be
  store settings the owner can change in the back office.
- **FR-027**: All new pages, panels and emails MUST work in English and Arabic, right to left in
  Arabic, at phone and desktop widths, and meet the accessibility checks of features 001 to 003.

### Key Entities *(include if feature involves data)*

- **Payment**: money received for an order: amount, way (online through Paymob: card, Apple Pay,
  wallet, installments; or recorded: cash at the showroom, card machine, cash on delivery, bank
  transfer), date, Paymob's reference when online, who recorded it, and whether it was removed.
  Every payment belongs to one order; one started at checkout belongs to the bag until Paymob
  confirms it, when the order is placed with it.
- **Payment request**: a payment the team asks for on a cash-on-delivery order: amount, link, until
  when it works, status (waiting, paid, ended, replaced) and the payment that settled it.
- **Refund**: money returned for an order: amount, way (through Paymob, or bank transfer), status
  (to send, on its way, sent, failed with a reason), date and who made it; a cancellation's refund also keeps
  the amount kept.
- **Order** (from feature 003): gains its payments, payment requests and refunds, the total paid
  and what is still to pay.
- **Store settings** (from feature 003): gain the default share asked for and how long a payment
  link works.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A shopper goes from "Place order and pay" to a confirmed, paid order in under 2
  minutes on a phone (Paymob's test mode, a card that needs no extra check).
- **SC-002**: 100% of orders marked paid online have Paymob's confirmation behind them (its verified
  notice, or its answer to the shop's own question); a forged, repeated or mismatched notice or
  answer changes nothing in every test.
- **SC-003**: Paying twice, pressing twice, or receiving the same notice several times never makes a
  second order, payment or email (each case tested).
- **SC-004**: For every order, the total paid minus refunds plus what is still to pay, less any
  money owed back or on its way back, equals what the order costs (its total, less money given
  back as goodwill; for a cancelled order, the amount kept), to the pound, in every test (online,
  requested, recorded, part and full refunds, cancellations).
- **SC-005**: The team asks for a payment, with the amount changed, in under 1 minute from opening
  the order, and the customer's email arrives within 2 minutes.
- **SC-006**: A customer can tell from the order page alone, in either language, what was paid, how,
  and what is left, without contacting the team (checked in Adel's review on his phone and his
  2560 px screen).
- **SC-007**: A refund through Paymob shows on the order within 5 minutes of Paymob confirming it.

## Assumptions

- Features 001 to 003 are merged and staging runs them; the bag, checkout, order page, order panel,
  emails, codes and offers carry over unchanged except where this spec says.
- **Paymob**: Adel opens the Paymob merchant account and gives its test keys for this feature, with
  cards (Visa, Mastercard, Meeza), Apple Pay, mobile wallets and installments with valU, souhoola
  and seven switched on (`docs/decisions.md`, Still open and Payments display); live keys come
  before launch (feature 006). Until the test keys exist, the automated tests use a stand-in that
  behaves like Paymob's test mode.
- **Messages go by email** for now; automatic WhatsApp copies of the payment request and receipts
  come with the Meta WhatsApp account, as for feature 003's messages (`docs/decisions.md`,
  Customers). Until then the team sends a payment link on WhatsApp itself, with "Send on WhatsApp"
  (FR-008).
- **Which orders get a payment request** is the team's call, each order (custom sizes included), with
  no fixed rule (`docs/decisions.md`, Orders and money 1).
- **An unpaid request does not cancel the order**: the order waits; the team sends a new link, or
  cancels it as a cancellation (nothing is cancelled automatically).
- **The default share** of 30% is of the order's total, delivery included, and never more than what
  is still to pay.
- **Ways the team records**: cash at the showroom, card machine at the showroom, cash on delivery and
  bank transfer (InstaPay included); the list is fixed in code and can change later.
- **Kept on cancellation**: the team decides each order (nothing, or up to 30% once production has
  started, Orders and money 11); production stages come with feature 005, so the site does not check
  whether production started.
- **Refunds of money paid by hand** are sent by the team outside the site (bank transfer) and only
  recorded here.
- Prices, fees and amounts include VAT; a refund does not change the VAT the order keeps (e-receipts
  are outside the site, Orders and money 7).
- A shopper paying online does not need an account; feature 003's guest checkout and order links
  apply.

**Out of scope for this feature**: a customer paying the rest of a cash-on-delivery order online
without a request from the team; changing an order's pieces after it is placed; WhatsApp messages
(with the Meta account); production stages, staff roles and payment reports (005); the "Payment"
policy page, live Paymob keys and the installment line under prices (006 or later); Sympl, Forsa,
Halan, bank installments and Aman/kiosk payments.
