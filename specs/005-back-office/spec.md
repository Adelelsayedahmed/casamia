# Feature Specification: Back office

**Feature Branch**: `005-back-office` (its phases, each on its own branch and pull request, are set
in the plan, as for features 001 to 004)

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "Feature 005", the back office as listed in `docs/phases.md` ("After
feature 001": 005 back office, with return requests) and set out in `docs/decisions.md` (Orders and
money, Delivery, Customers, Admin / content), `docs/content-model.md` and `docs/tech-spec.md` (Admin
and back office, Build phases 5).

This feature gives Casamia's team the tools to run the shop from day to day. An order moves through
the workshop in stages (in production, quality check, ready) and gets a delivery day; the customer
sees each step on the order's page and by email. Each person on the team signs in with their own
account and sees only what their role needs: owner, sales or workshop. A free consultation booked on
the site arrives in the back office, on a list and a calendar. The owner edits the homepage's photos
and words without a developer. A customer can ask to return a piece within 14 days of its delivery,
and the owner sees reports of orders, money and best sellers.

Features 003 and 004 built the order's page, its emails, the "Casamia order" panel, the payments and
the refunds; this feature adds to them in the same places. Feature 001 built the booking drawer,
which shows a thank-you but keeps nothing, and a homepage whose words and photos change only with
the code; this feature puts both in the team's hands. Nothing launches between the features (launch
is feature 006).

## Clarifications

### Session 2026-12-26

- Q: Which pieces can come back when nothing is wrong with them? → A: Only pieces sold from stock,
  within 14 days. A piece made to order, in a standard or a custom size, comes back only when it is
  faulty, damaged or not what was ordered, and the site says so before the customer orders (Adel,
  option B, https://claude.ai/artifact/3PcwuybsPP1dVDs685U99k). His lawyer must agree for standard
  sizes before launch, as the law is not clear on them (FR-033 to FR-035).
- Q: What may Sales do with money that goes back? → A: Nothing by themselves: only the Owner sends a
  refund, cancels an order with money paid or removes a recorded payment (Adel, option A,
  https://claude.ai/artifact/DmHcHmup2ccw5HqEqZxDkA) (FR-016).
- Q: When an order has a piece that is ready now and a piece that takes weeks to make, does the ready
  piece wait so that everything arrives together? → A: Yes. An order moves as one and is delivered
  once, and checkout says so when it mixes them (Adel, option A,
  https://claude.ai/artifact/M4GXs4ybdjCLN7HNV1rTAa) (FR-001, FR-011).
- Q: What may Sales change in the catalogue? → A: The stock numbers only. Products, photos, prices and
  sales are changed by the Owner alone (Adel, option A,
  https://claude.ai/artifact/Xxp4Z5XJGXCGzs3WZvri98) (FR-014, FR-015).
- Q: Who types a code from their phone, as well as their password, to sign in? → A: Nobody. Everyone
  signs in with a password only, and signing in to an account pauses for 15 minutes after 5 wrong
  passwords in a row (Adel, option C, https://claude.ai/artifact/Wie1EDq4TkBXsJHbcy8i8n) (FR-020).
- Q: Can the team hold more than one consultation at the same hour? → A: Yes, up to a number that the
  Owner sets in the back office; a time closes when that many bookings are confirmed for it (Adel,
  option B, https://claude.ai/artifact/7n3wRZSLa93oZ3gWuJ3iX8) (FR-014, FR-026).
- Q: When a customer changes their mind about a piece with nothing wrong with it, who pays for
  collecting it? → A: The customer. The trip costs the same as delivery to their governorate and comes
  off the refund; bringing the piece to the showroom is free (Adel, option A,
  https://claude.ai/artifact/T6RQ1Zr5EFg74ATjS5yVno) (FR-036, FR-038).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An order moves through the workshop (Priority: P1)

Karim's custom sofa (order 1045) is ordered. The team opens the order and presses "Start
production". Karim gets an email that his order is being made, and his order's page shows "In
production". In the workshop, Hany opens the list of orders to make: 1045 is there with the piece,
its size of 242 × 100 × 85 cm, its fabric and the day it is due, and no name, phone or price. When
the sofa is finished he moves it to "Quality check", then to "Ready". Karim gets a second email: his
order is ready, and the team will call him to agree the delivery day.

**Why this priority**: Most pieces are made to order over several weeks. Today an order goes from
"Placed" straight to "Delivered", so neither the team nor the customer can tell where it stands.

**Independent Test**: Place an order for a made-to-order piece, move it through every stage, and
check the back office's list, the order's timeline, the customer's page and the two emails, in
English and Arabic.

**Acceptance Scenarios**:

1. **Given** a placed order with a made-to-order piece, **When** the team starts production,
   **Then** the order shows "In production" in the back office and on the customer's page, and the
   customer gets one email in the order's language.
2. **Given** an order in production, **When** the workshop moves it to "Quality check", **Then** the
   back office shows it, the customer's page still says "In production", and no email goes out.
3. **Given** an order in quality check, **When** it is moved to "Ready", **Then** the customer's page
   shows "Ready" and the customer gets one email.
4. **Given** an order whose pieces are all sold from stock, **When** the team packs it, **Then** they
   mark it "Ready" without the production stages, and it never appears on the workshop's list.
5. **Given** a stage chosen by mistake, **When** the team moves the order back, **Then** the timeline
   keeps both moves with who made them and when, and the customer gets no email about going back nor
   a second one for a stage already announced.
6. **Given** an order waiting for a payment the team asked for, **When** someone starts its
   production, **Then** the back office says which amount is not paid yet, and only the owner or
   sales can go on.
7. **Given** an order with a cancellation request waiting, **When** someone starts its production,
   **Then** it is refused until the request is answered.

---

### User Story 2 - The team plans the deliveries (Priority: P1)

Order 1045 is ready. Salma, from sales, calls Karim and they agree on Wednesday 6 January, between
10 am and 2 pm. She sets that day on the order, chooses "Casamia's team" and adds the note "third
floor, no lift". Karim gets an email with the day and hours, and his order's page shows them. On
Tuesday evening Salma opens Deliveries, sees Wednesday's three deliveries, and prints the day for
the driver: each address, mobile, pieces and the cash to collect, EGP 59,611 for Karim. After the
delivery she presses "Mark delivered" as before.

**Why this priority**: A sofa cannot be left at a door. The day must be agreed, remembered by the
team and known to the customer (`docs/tech-spec.md`, Delivery across Egypt).

**Independent Test**: Set, change and remove a delivery day on test orders; check the Deliveries
page, the printed day, the customer's page and the emails.

**Acceptance Scenarios**:

1. **Given** an order not delivered or cancelled, **When** the team sets a delivery day (today or
   later), **Then** they can add hours (from and to), who delivers (Casamia's team, a freight partner
   or a courier) and a note for the driver, and the customer gets one email with the day and hours.
2. **Given** a day already set, **When** the team changes the day or hours, **Then** the customer
   gets an email with the new ones; a change to the note alone sends nothing.
3. **Given** a parcel sent by courier, **When** the team types the courier's name and tracking link,
   **Then** the customer's page shows both.
4. **Given** the Deliveries page, **When** it opens, **Then** it shows the orders that are ready with
   no day yet, those whose day has passed without being delivered, and the coming days in order.
5. **Given** a day with deliveries, **When** the team prints it, **Then** the sheet lists each order
   with its number, name, mobile, full address, landmark, pieces, note and the amount to collect.
6. **Given** a cancelled order that had a delivery day, **When** the Deliveries page opens, **Then**
   it is no longer there.

---

### User Story 3 - Each person on the team has their own account (Priority: P1)

The owner adds Salma as "Sales" and Hany as "Workshop", with their email addresses. Each gets a link
and chooses a password. Salma sees orders, customers, payments, deliveries, consultations and
returns. Hany sees the workshop's list only: what to make, in which size and fabric, and by when.
When Hany leaves, the owner switches his account off and he is signed out at once.

**Why this priority**: Until now only the owner's account exists, so nobody else can work in the back
office without seeing everything. The constitution requires customers' phones and addresses to be
visible by role only.

**Independent Test**: Sign in as each role and try every page and every action, including those the
role should not have, by the menu and by typing a page's address.

**Acceptance Scenarios**:

1. **Given** the owner is signed in, **When** they add a person with an email and a role, **Then**
   that person gets an email with a link that works once, for 7 days, to choose a password.
2. **Given** a workshop account, **When** it opens an order from its list, **Then** it sees the
   pieces, sizes, fabrics, quantities, stage and due day, and no name, phone, address, email, price
   or payment.
3. **Given** any role, **When** it opens a page or tries an action that its role does not have,
   **Then** it is refused, also when the address is typed by hand, and nothing is shown or changed.
4. **Given** the owner changes a person's role or switches the account off, **When** that person does
   anything next, **Then** the change already applies.
5. **Given** only one owner, **When** someone tries to remove, switch off or change the role of that
   account, **Then** it is refused.
6. **Given** an order with money paid, **When** Sales opens it, **Then** they can ask for and record
   payments, while refunding, cancelling the order and removing a payment are not offered and the
   panel says that the owner does these; the owner sees them all.
7. **Given** twenty new throws arrive, **When** Sales opens the throw, **Then** they can change how
   many are in stock, while its words, photos, prices and whether the shop shows it can only be read.
8. **Given** a person who forgot their password, **When** they ask for a new one on the sign-in page,
   **Then** they get an email with a link that works once, and the page answers the same way whether
   or not the address has an account.
9. **Given** 5 wrong passwords in a row for one address, **When** anyone tries again within 15
   minutes, **Then** it is refused, even with the right password, and the page says to wait or to
   choose a new password by email.

---

### User Story 4 - A consultation booked on the site reaches the team (Priority: P1)

Mona presses "Book a free consultation" on the homepage, picks "In your home", "A room", Sunday 10
January at 3 pm, and leaves her name and mobile. The team gets an email, and the booking waits in
Consultations. Salma calls Mona within the day, takes her address, and confirms. The calendar shows
it on Sunday at 3 pm. Two people can take consultations, so the time is offered to one more visitor,
and closes once a second booking is confirmed for it.

**Why this priority**: The drawer already promises "We call you within a day to confirm", but the
request goes nowhere, so a real visitor would never be called.

**Independent Test**: Book from the site in each language and for each place, then confirm, move and
cancel in the back office; check the list, the calendar, the times the drawer offers and the emails.

**Acceptance Scenarios**:

1. **Given** a filled booking drawer, **When** the visitor sends it, **Then** the booking is kept
   with everything they chose and typed, the thank-you shows, and the team gets an email.
2. **Given** a visitor who left an email, **When** they send the request, **Then** they get an email
   saying it was received and the team will call; when it is confirmed, moved or cancelled they get
   an email saying so, in the language they booked in.
3. **Given** a waiting booking, **When** the team confirms it, **Then** they can first change the
   place, day and time, and add an address for a home visit or a link for a video call.
4. **Given** the Owner has set 2 consultations at the same time, **When** a visitor opens the drawer,
   **Then** a time with one confirmed booking is offered, a time with two is not, and a booking only
   asked for closes nothing.
5. **Given** two visitors with the last place at a time open, **When** it is confirmed for one before
   the other sends, **Then** the other is told that the time has just been taken and keeps everything
   else they typed.
6. **Given** a booking that has waited more than a day, **When** the team opens Consultations,
   **Then** it is marked as late and listed first.
7. **Given** a customer who asks by phone or WhatsApp, **When** the team adds a booking by hand,
   **Then** it takes a place at its time like any other.
8. **Given** the booking can't be saved, **When** the visitor sends it, **Then** no thank-you shows;
   the drawer says it didn't go through, keeps what was typed, and offers WhatsApp.

---

### User Story 5 - The owner edits the homepage (Priority: P2)

The winter sale is ending. The owner opens the homepage's content page, replaces the sale's three
photos, writes its new title in English and Arabic, sets its end day, and changes the top bar's
line. Within 5 minutes the site shows it all, in both languages, with the same design.

**Why this priority**: Adel decided what is editable from the admin on 5 to 15 December 2026; today
each of those words and photos needs a code change. The site works without it, so it comes after the
daily work.

**Independent Test**: Change every item on the page, one at a time, and check the homepage, header
and footer in both languages at phone and desktop widths; then empty each optional item.

**Acceptance Scenarios**:

1. **Given** the content page opens for the first time, **When** the owner looks at it, **Then** it
   holds the words and photos the site shows today, and the site looks the same as before.
2. **Given** a changed text or photo, **When** the owner saves, **Then** the site shows it within 5
   minutes, in both languages.
3. **Given** a text with only one language filled, or a photo without its description in both,
   **When** the owner saves, **Then** nothing is saved and the page names what is missing.
4. **Given** an optional item is emptied (Instagram, the showroom's address, the sale), **When** the
   site shows it, **Then** that part is left out and the page around it still looks right.
5. **Given** the back office can't be reached, **When** a visitor opens the site, **Then** the
   homepage shows the last content it read.

---

### User Story 6 - A customer asks to return a piece (Priority: P2)

Nadia received a throw and two cushions, sold from stock, and the throw's colour does not suit her
room. On her order's page she presses "Ask to return", ticks the throw and picks "I changed my mind".
She asks for it to be collected, reads that the EGP 150 trip comes off the EGP 1,200 she paid for it,
so she gets EGP 1,050 back, and sends the request. The team sees it on the order, accepts it and
agrees a day. Once the throw is back and in good condition, Salma records it as received. The owner
sees EGP 1,050 offered as the refund and sends it, and Nadia gets her money the way she paid.

**Why this priority**: Returns are rarer than orders, and until then customers ask by phone or
WhatsApp (`docs/phases.md`). Egyptian law gives customers 14 days, so the shop needs a fair,
recorded way before launch.

**Independent Test**: On delivered test orders paid in each way, ask to return some and all of the
pieces, accept one and decline another, receive the pieces, refund, and check the order, its page,
the stock and the emails; then try again after the days have passed.

**Acceptance Scenarios**:

1. **Given** an order delivered within the last 14 days, **When** the customer opens its page,
   **Then** "Ask to return" is offered with its pieces, a quantity for each and a reason, with room to
   explain. A piece sold from stock takes any reason (changed my mind, faulty or damaged, not what I
   ordered); a piece made to order takes the last two only, and the page says why.
2. **Given** an order delivered more than 14 and at most 30 days ago, **When** its page opens,
   **Then** only "faulty or damaged" and "not what I ordered" can be chosen; after 30 days the page
   points to WhatsApp instead.
3. **Given** a request is sent, **When** the team opens the order, **Then** the request shows with
   its pieces and reason, the team has had an email, and nothing is refunded or changed by itself.
4. **Given** a waiting request, **When** the team accepts or declines it (with a reason), **Then**
   the customer gets an email saying so and what happens next, and the order's page shows it.
5. **Given** the pieces are back, **When** the team records them as received, **Then** the refund
   offered to the owner is the amount the customer was shown when asking; the owner can change it
   before sending, never above what was paid and not yet refunded.
6. **Given** an order paid in cash, **When** its return is refunded, **Then** the money goes back by
   bank transfer, recorded as in feature 004; money paid online goes back through Paymob.
7. **Given** returned pieces that can be sold again, **When** the team says so, **Then** the stock of
   a piece sold from stock goes up by that quantity.
8. **Given** a made-to-order sofa, **When** a shopper looks at its product page or at checkout,
   **Then** it says that the piece is made for them and can be returned only if something is wrong
   with it; a throw sold from stock says that it can be returned within 14 days, unused.
9. **Given** a customer who changed their mind, **When** they choose to have the piece collected,
   **Then** the page shows the trip's cost and what they get back before they send the request; when
   they choose to bring it to the showroom, or the piece is faulty, damaged or not what they ordered,
   nothing is taken off.

---

### User Story 7 - The owner sees how the shop is doing (Priority: P3)

At the end of January the owner opens Reports and picks the month: how many orders came in and for
how much, the money collected online, at the showroom and on delivery, what was refunded, what is
still to pay on cash-on-delivery orders, and the ten best-selling pieces. They download it for the
accountant.

**Why this priority**: The same facts can be found order by order; the report saves time and is
needed only once orders come in regularly.

**Independent Test**: With a known set of test orders, payments and refunds, check every figure of a
period by hand, then open the download in a spreadsheet.

**Acceptance Scenarios**:

1. **Given** a period (this month, last month, or from one day to another), **When** the owner opens
   the report, **Then** it shows the orders placed and their total, the orders cancelled, the money
   collected by each way of paying, the refunds, and the net amount collected.
2. **Given** cash-on-delivery orders not yet paid in full, **When** the report opens, **Then** it
   lists them with what is still to pay on each and the sum.
3. **Given** the best sellers, **When** the owner looks, **Then** each piece shows how many were sold
   and for how much, without cancelled orders and returned pieces.
4. **Given** any report, **When** the owner downloads it, **Then** the file opens in a spreadsheet
   with the same figures and readable Arabic.

---

### Edge Cases

- **A mixed order** (a cushion from stock and a made-to-order sofa) moves and is delivered as one: it
  is "Ready" when every piece is. It has one delivery fee and one delivery, and checkout says that
  the pieces arrive together, so a customer in a hurry can place two orders.
- **An order is cancelled in the middle of production**: it leaves the workshop's list and the
  Deliveries page at once. What Casamia may keep follows its stage: nothing before production
  started, up to 30% after (`docs/decisions.md`, Orders and money 11).
- **An order is marked delivered before it was "Ready"** (a small piece handed over at the
  showroom): it is allowed, as today; the timeline shows the stages it really had.
- **Two people move the same order at the same moment**: the second is told that the order has moved
  and sees its present stage; the customer gets one email.
- **An order is late**: its due day (the day it was placed plus the longest lead time of its pieces)
  has passed and it is not ready. The workshop's list and the orders' list mark it.
- **An order placed before this feature** shows as "Placed" or "Delivered", as it is, and can move on
  from there.
- **An email can't be sent** (a stage, a day, a booking): the change is still saved, and the email is
  tried again as in feature 003.
- **A visitor sends many bookings**: the number from one internet address is limited, as for the
  shop's other forms, with a message that offers WhatsApp.
- **The number of consultations at the same time is lowered** below what is already confirmed: the
  confirmed bookings stay, and the time shows as full.
- **A booking's day has passed**: it stays in the list as "Done" or "Cancelled", or waits to be
  marked as one of them; it can no longer be moved to a past day.
- **The sale's end day passes**: the sale banner and the top bar's sale line leave the site by
  themselves, as today; the content stays on the content page.
- **A photo that is too small, too heavy or not a photo** is refused with the size that is needed.
- **Two owners edit the content at the same time**: the second to save is told that it changed
  meanwhile and sees the new version, so nobody's words are lost silently.
- **A made-to-order product with pieces ready in stock**: what counts is what the customer was told
  when ordering. A piece sold as "Ready to ship" was not made for them, so it can be returned like
  any piece from stock; one sold as "Made to order" can't.
- **A product changes from made to order to sold from stock, or back**: orders already placed keep the
  rule they were placed with.
- **A piece is returned twice**: a piece already in a waiting or accepted request, or already
  returned, can't be asked for again.
- **A return on an order that used a code**: the refund offered is the price after the code, so the
  customer gets back what they paid.
- **The trip back costs more than the pieces**: the refund shown is zero, never below, and the page
  shows that bringing them to the showroom costs nothing.
- **A return after free delivery**: the trip back still costs the governorate's delivery fee.
- **One request with a faulty piece and one the customer changed their mind about**: Casamia pays the
  trip.
- **A person's account is switched off while a form is open**: saving is refused and they see the
  sign-in page.

## Requirements *(mandatory)*

### Functional Requirements

**Production stages**

- **FR-001**: Every order MUST have one stage at a time: Placed, In production, Quality check, Ready,
  Delivered or Cancelled. The stage MUST be the whole order's, not each piece's, and an order MUST be
  delivered once, with all its pieces. An order with nothing made to order MUST be able to go from
  Placed straight to Ready.
- **FR-002**: The team MUST be able to move an order to the next stage, and back to an earlier one to
  correct a mistake. Every move MUST be kept with its day, time and the person who made it, and shown
  as a timeline on the order.
- **FR-003**: Nothing MUST move an order to a stage by itself, except "Mark delivered" and
  cancelling, which set Delivered and Cancelled as today.
- **FR-004**: Starting production MUST be refused while a cancellation request waits. While a payment
  the team asked for is unpaid, it MUST name the amount and go on only when the owner or sales
  confirms.
- **FR-005**: The back office MUST have a workshop list of the orders to make (Placed, In production,
  Quality check) that hold at least one made-to-order piece: order number, each piece with its
  photo, size or custom measurements, fabric and quantity, the stage, and the due day, earliest
  first, with late orders marked.
- **FR-006**: The orders' list MUST be possible to filter by stage.
- **FR-007**: When an order with money paid is cancelled, the amount Casamia may keep MUST be 0 if
  its production never started, and up to 30% of the order's total otherwise (feature 004, FR-017,
  and `docs/decisions.md`, Orders and money 11).

**Deliveries**

- **FR-008**: The team MUST be able to set, change and remove an order's delivery day, with optional
  hours (from and to), who delivers (Casamia's team, a freight partner, a courier), a note that only
  the team sees and, for a courier, its name and tracking link.
- **FR-009**: The back office MUST have a Deliveries page: ready orders with no day, orders whose day
  has passed undelivered, and the coming days in order, each delivery with its governorate, name,
  pieces, who delivers and the amount to collect.
- **FR-010**: The team MUST be able to print one day's deliveries with everything the driver needs:
  order number, name, mobile, full address and landmark, pieces, note and the amount to collect.

**What the customer sees**

- **FR-011**: The order's page MUST show the order's steps: Placed, In production (only when
  something is made to order), Ready, the delivery day and hours once set, and Delivered, or
  Cancelled. "Quality check" MUST show as In production. It MUST show the courier's name and
  tracking link when there are any. When an order mixes pieces ready now with pieces made to order,
  checkout MUST say, before it is placed, that they arrive together and in about how many weeks, and
  the order's page MUST say it until it is delivered.
- **FR-012**: The customer MUST get an email in the order's language, once each, when production
  starts and when the order is ready, and each time a delivery day or its hours are set or changed.
  When an order becomes ready and already has a delivery day, the one email MUST say both.

**Staff accounts and roles**

- **FR-013**: Every person MUST sign in with their own account, which has exactly one role: Owner,
  Sales or Workshop.
- **FR-014**: The **Owner** MUST have everything, and alone MUST have: staff accounts, homepage
  content, settings, reports, the newsletter list, and changing products, prices, sales, codes,
  offers, looks, collections, categories, the shop's order, delivery fees, size rules and how many
  consultations can be held at the same time.
- **FR-015**: **Sales** MUST have orders and their stages, customers, asking for and recording
  payments, deliveries, consultations, returns and reviews, and MUST be able to change how many
  pieces are in stock. They MUST see products and prices without changing them.
- **FR-016**: Only the Owner MUST be able to send a refund (and try a failed one again, or record its
  bank transfer as sent), cancel an order with money paid, accept a cancellation request on one, and
  remove a recorded payment. For these, Sales MUST see that the owner does it. Sales MUST be able to
  cancel an order with nothing paid, answer its cancellation request, and decline any cancellation
  request.
- **FR-017**: **Workshop** MUST have the workshop list and the stages In production, Quality check
  and Ready, and nothing else. It MUST NOT see any customer's name, phone, address or email, nor any
  price or payment.
- **FR-018**: A role's limits MUST hold however the back office is reached (menu, typed address,
  direct request, export), and a refused action MUST change nothing.
- **FR-019**: The Owner MUST be able to add a person (email and role), send the invitation again,
  change a role and switch an account off or on. A change MUST apply from the person's next action,
  and switching off MUST sign them out. There MUST always be at least one active Owner.
- **FR-020**: An invitation link MUST work once and for 7 days; a link for a new password MUST work
  once and for 15 minutes, and asking for it MUST NOT reveal whether an address has an account.
  Signing in MUST need the email and password only. After 5 wrong passwords in a row for one address,
  signing in with it MUST pause for 15 minutes, or until a new password is chosen by email, and the
  answer MUST be the same whether or not the address has an account.
- **FR-021**: Stage moves, delivery days, payments, refunds, returns, consultations and content
  changes MUST keep who made them and when, also after that person's account is switched off.

**Consultations**

- **FR-022**: Sending the booking drawer MUST keep the booking (place, what is planned, day, time,
  name, mobile, email, note, language and when it was sent) as Waiting, and MUST show the thank-you
  only once it is kept.
- **FR-023**: The team MUST get an email for each new booking, at the address set in feature 003.
  A visitor who left an email MUST get one, in the language they booked in, when the request is
  received, confirmed, moved or cancelled.
- **FR-024**: The back office MUST have a Consultations page with a list (Waiting first, those over a
  day old marked late) and a calendar by week and by month.
- **FR-025**: The team MUST be able to confirm, move, cancel and mark a booking as done, add an
  address or a video link and a note, add a booking by hand, and open the visitor's WhatsApp with a
  ready message of the confirmed place, day and time.
- **FR-026**: The Owner MUST be able to set how many consultations can be held at the same time, one
  number for every day and time, 1 or more, starting at 1. A time is full when that many bookings are
  confirmed for it, whatever their places. The drawer MUST NOT offer a full time, and MUST refuse one
  that became full meanwhile, keeping everything else the visitor typed. A day with no time left MUST
  show as full. The team MUST NOT be able to confirm, move or add a booking into a full time, and the
  calendar MUST show how many places each time has left.
- **FR-027**: Bookings from one internet address MUST be limited, as for the shop's other forms.

**Homepage content**

- **FR-028**: The Owner MUST be able to edit every item marked "Admin" for the homepage, header and
  footer in `docs/content-model.md` that is not already edited elsewhere: the top bar's sale line and
  rotating lines; the hero's slides and line; the sale banner's photos, texts, link and end day; the
  made-to-measure banner; the designer spread; the showroom's photo, line, address and hours; the
  header, Help and More links; the WhatsApp number and Instagram account; the newsletter line; and
  which payment badges show.
- **FR-029**: Every text MUST have English and Arabic, and every photo a description in both and a
  choice of which part stays in view when it is cropped. Saving MUST be refused, naming the item,
  when one is missing or a link does not lead to a page of the site or a secure web address.
- **FR-030**: The Owner MUST be able to add, remove and reorder slides, top-bar lines and links, with
  at least one hero slide always kept.
- **FR-031**: A saved change MUST show on the site within 5 minutes. When the back office can't be
  reached, the site MUST show the last content it read.
- **FR-032**: The content page MUST start with today's words and photos, so that switching to it
  changes nothing a visitor sees. The sections' order and design MUST stay in the code.

**Returns**

- **FR-033**: "Ask to return" MUST show on a delivered order's page for 14 days from its delivery for
  any reason, for pieces sold from stock, and for 30 days for any piece that is faulty, damaged or
  not what was ordered.
- **FR-034**: A piece made to order, in a standard or a custom size, MUST be returnable only when it
  is faulty, damaged or not what was ordered. Whether a piece was made to order or sold from stock
  MUST be kept on the order as the customer was told when placing it.
- **FR-035**: Every product page and the checkout MUST say, before the customer orders, whether each
  piece can be returned within 14 days or only if something is wrong with it.
- **FR-036**: The customer MUST be able to choose the pieces, a quantity for each, a reason, an
  explanation, and whether the pieces are collected or brought to the showroom. The page MUST show
  what they will get back, and what is taken off for the trip, before the request is sent. The
  customer MUST be able to follow the request on the order's page: Sent, Accepted, Declined (with the
  team's reason), Received, Refunded.
- **FR-037**: Every return MUST be decided by the team; nothing is accepted, refunded or restocked by
  itself. The back office MUST list the requests, those waiting for an answer first. The team MUST
  be able to accept or decline a request, record pieces as received with their condition, and start
  a return by hand for a customer who asked by phone or WhatsApp.
- **FR-038**: The refund offered for a return MUST be what was paid for the returned pieces after
  discounts. When the customer changed their mind and the pieces are collected, the delivery fee of
  the order's governorate on the day of the request MUST be taken off, once for each request; when
  they are brought to the showroom nothing is. The first delivery's fee MUST NOT be given back for a
  change of mind. When a piece is faulty, damaged or not what was ordered, nothing MUST be taken off,
  and the first delivery's fee MUST be added when the whole order comes back for that reason. The
  Owner MUST be able to change the refund, never above what was paid and not yet refunded.
- **FR-039**: A return's refund MUST go back the way the money came: through Paymob for money paid
  online, by bank transfer for money paid by hand. It MUST be recorded, shown and emailed as in
  feature 004.
- **FR-040**: An accepted return whose pieces are back MUST show the day by which the refund is due
  (7 days after they were received) until the Owner sends it.
- **FR-041**: The team MUST get an email for each new request and when returned pieces wait for their
  refund, and the customer one when the request is accepted, declined and refunded.

**Reports**

- **FR-042**: The Owner MUST be able to see, for this month, last month or any period (days in Egypt
  time): orders placed and their total, orders cancelled, money collected by each way of paying,
  refunds, the net amount collected, and the best-selling pieces by number and amount.
- **FR-043**: Reports MUST list the cash-on-delivery orders with money still to pay, with each amount
  and the sum, as they stand now.
- **FR-044**: Every report MUST be possible to download as a file that opens in a spreadsheet, with
  the same figures.

**Everywhere**

- **FR-045**: Every new page and email the customer sees MUST work in English and Arabic, right to
  left in Arabic, at phone and desktop widths, and meet the accessibility checks of features 001 to
  004. The back office's own pages stay in English, as today, and MUST show customers' Arabic text
  correctly.
- **FR-046**: The workshop list, a stage move and the Deliveries page MUST be usable on a phone.

### Key Entities *(include if feature involves data)*

- **Order** (from features 003 and 004): gains its stage, the timeline of its moves, its due day and
  its delivery.
- **Stage move**: one step of an order's timeline: from which stage to which, when, by whom, and
  whether the customer was told.
- **Delivery plan**: an order's agreed day and hours, who delivers, the driver's note, and the
  courier's name and tracking link.
- **Staff member**: a person with an account in the back office: name, email, one role (Owner, Sales,
  Workshop), and whether it is invited, active or switched off.
- **Consultation**: a booking: place, what is planned, day and time, the visitor's name, mobile, email
  and note, language, address or video link, status (waiting, confirmed, done, cancelled), and who
  handled it.
- **Homepage content**: the editable words, photos, links and settings of the homepage, header and
  footer, in English and Arabic, with who changed them last and when.
- **Return request**: the pieces and quantities of a delivered order a customer wants to give back,
  the reason and explanation, how the pieces come back and what the trip costs the customer, status
  (sent, accepted, declined, received, refunded), the team's answer, the pieces' condition, and the
  refund that settled it.
- **Report**: figures worked out from orders, payments, refunds and returns for a period; it stores
  nothing of its own.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Anyone on the team can tell where an order stands and who moved it last within 10
  seconds of opening it, and moves it to its next stage in at most 2 presses.
- **SC-002**: A customer can tell from the order's page alone, in either language, which step the
  order is at and which day it arrives (checked in Adel's review on his phone and his 2560 px
  screen).
- **SC-003**: 95% of the emails for a stage, a delivery day, a booking or a return arrive within 2
  minutes, and none is sent twice for the same event in any test.
- **SC-004**: In a test of every page and every action, each role gets exactly what its list allows:
  no refused page or action shows or changes anything, and the Workshop role never receives a
  customer's name, phone, address or email, or a price.
- **SC-005**: 100% of bookings sent from the site are in the back office before the visitor sees the
  thank-you, and no booking is ever confirmed into a full time, also when two are confirmed at once.
- **SC-006**: The Owner changes the sale's photos, title, end day and top-bar line, in both
  languages, in under 10 minutes without help, and the site shows them within 5 minutes.
- **SC-007**: On the day the homepage moves to the content page, its pictures match those from before
  in both languages at phone and desktop widths.
- **SC-008**: For every return tested, the money refunded never exceeds what was paid, and the
  order's total paid, refunded and still to pay add up to the pound, as in feature 004.
- **SC-009**: Every figure of a report equals the sum worked out by hand from the test orders, to the
  pound, and a month of 1,000 orders shows in under 3 seconds.
- **SC-010**: Planning a delivery (day, hours, who, note) takes under 1 minute from opening the
  order, and a day's sheet prints in 2 presses from the Deliveries page.

## Assumptions

- Features 001 to 004 are merged and staging runs them. The order panel, order page, emails,
  payments, refunds, cancellation requests, reviews and the booking drawer's design carry over
  unchanged except where this spec says.
- **"Quality check" is for the team only**: it tells the customer nothing they can act on.
- **The due day is for the team only.** The product page keeps its lead time in weeks, and no
  delivery date is promised at checkout (`docs/decisions.md`, Orders and money 6).
- **Deliveries are agreed by phone**, and the team types the day. The hours are free to type, with no
  fixed delivery windows. Drivers do not sign in; they get the printed day.
- **Couriers**: no courier account exists yet, so the team types the courier's name and tracking
  link. Bringing the tracking in by itself waits for that account.
- **Messages go by email.** Automatic WhatsApp copies come with Casamia's Meta WhatsApp account, as
  for features 003 and 004.
- **The days and times of consultations** stay as Adel set them (14 days, Fridays included; 11 am, 1,
  3, 5 and 7 pm) and stay in the code (`docs/content-model.md`). Which designer takes a booking is
  the team's to arrange, in its note.
- **Content has no drafts**: what the Owner saves goes to the site. A preview can come later if it is
  missed.
- **The return periods** follow Egypt's Consumer Protection Law (Law 181 of 2018, read in an English
  translation on 26 Dec 2026): 14 days from receiving the piece without a reason, with an exception
  for pieces made to the customer's own specifications; 30 days for a faulty piece, at no cost to
  the customer; and for online orders the money back the way it was paid, within 7 days of the piece
  coming back. Adel's lawyer must confirm before launch, with the returns policy (feature 006), that
  the exception covers a standard piece made to order, and that the customer pays for the trip back
  when they changed their mind (Clarifications). If the exception does not cover it, standard pieces
  made to order follow the rule of pieces from stock, and only custom sizes keep the exception.
- **An exchange** is a return and a new order.
- **Reports** count an order on the day it was placed, and a payment or refund on the day it was made.
- **Accounts for the team** need an email address each, which can receive the invitation.
- How each page, panel and email looks, which of its texts are editable, and how its data is stored
  are Adel's picks from samples, in the plan and in each phase, as for features 001 to 004.

**Out of scope for this feature**: automatic WhatsApp messages (with the Meta account); a link to a
courier's or freight company's system; delivering an order in parts; the customer choosing the
delivery day on the site; accounts for drivers; exchanges in one step; a stock of wood, fabric or
other materials; roles beyond the three; a second step at sign-in (a code from the phone); an Arabic back office; hiding the product form's unused
fields (Adel decides at stabilization); the returns, privacy and other policy pages, analytics, real
photos and the domain (006).
