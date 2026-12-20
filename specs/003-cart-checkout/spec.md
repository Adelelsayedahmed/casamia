# Feature Specification: Cart and checkout

**Feature Branch**: `003-cart-checkout` (its phases, each on its own branch and pull request, are
set in the plan, as for features 001 and 002)

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "Feature 003", the cart and checkout as listed in `docs/phases.md`
("After feature 001": 003 cart and checkout, with coupon codes, wishlist, order tracking and order
history, and the newsletter made fully working) and set out in `docs/decisions.md` (Orders and
money, Customers, Delivery) and `docs/tech-spec.md`.

This feature lets people buy. A shopper puts pieces in the bag (a standard size and fabric, a custom
size, fabric samples), checks out as a guest with an Egyptian address, sees the delivery fee of
their governorate and the VAT their total includes, and places the order to pay in cash on delivery.
The order is a real order from the moment it is placed, under one order number, in the back office's
Orders list. The customer gets an email for each step, follows the order on its own page, can ask to
cancel it, and reviews the pieces once delivered. Customers may open an account for their order
history, saved addresses and a wishlist. Coupon codes the owner creates take money off the bag, and
free-delivery offers waive the delivery fee. The footer's newsletter starts saving sign-ups and
sends a welcome email.

Paying online through Paymob arrives with feature 004, in the same place on the checkout page;
until then the checkout offers cash on delivery only (Assumptions). Nothing launches between the
features (launch is feature 006).

## Clarifications

### Session 2026-12-20

- Q: Which sign-in methods does this feature build, and do order updates also go on WhatsApp?
  Both need Casamia's Meta WhatsApp Business account, not set up yet. Samples:
  https://claude.ai/artifact/Ahf9Q32e4FNdVwGRLfbqQ9 → B: "Email now, WhatsApp later" (Adel).
  Customers sign in with a link sent to their email, and order updates go by email. Signing in
  with a mobile (a code on WhatsApp) and order updates on WhatsApp are added once the Meta account
  is ready, with no change for existing accounts. Recorded in `docs/decisions.md`, Customers.
- Q: May checkout's mobiles be from another country, and must the customer's own mobile and the
  mobile to call on delivery both be asked? Samples: https://claude.ai/artifact/GForq1MZMHmwqk9JGxNW86
  → Adel's own answer: "Only keep one number, which may be a foreign number as well." Checkout asks
  for one mobile, used for the order, its messages and the delivery team; it may be from any
  country, picked from the booking drawer's list with Egypt first. Recorded in
  `docs/decisions.md`, Customers.
- Q: Should a coupon code also take money off pieces that are already on sale? Samples:
  https://claude.ai/artifact/5fewVhwYmHpZL1G7L2aUNW → A: "Sale pieces included" (Adel). A code
  takes its money off every piece in the bag at the price the bag shows, sale prices included, so
  a sale piece may get both discounts (15% sale, then a 10% code: about 23.5% off). Recorded in
  `docs/decisions.md`, Admin / content.
- Q: In this feature, can the team record a part payment on an order, such as 30% paid at the
  showroom, or only the full amount on delivery? Samples:
  https://claude.ai/artifact/8yyYQXDTCP5sUmXjZWqUZi → Deferred to feature 004 (Adel: "Don't
  focus on this until we complete the payment in feature 4"). This feature records only the cash
  taken on delivery; payments before delivery (at the showroom, part payments) are decided with
  feature 004's payments. Noted in `docs/decisions.md`, Still open.
- Q (raised by Adel with the data model, `/speckit-plan`): Can the owner offer free delivery when
  the order exceeds an amount, or under other conditions? Samples:
  https://claude.ai/artifact/EmrLy5upYJgnq34TPvgRkb and
  https://claude.ai/artifact/P8LzFG6H9QrjRFonz9PsM7 → B, then rule B (Adel). An offer's
  conditions, each optional: a minimum order, the governorates, start and end dates, a code
  (without one it applies by itself), and the categories or collections it covers. An offer with
  categories or collections applies only when every piece in the bag is from them and the bag
  reaches the minimum ("textiles from EGP 5,000" and "mattresses from EGP 20,000" are two offers).
  Recorded in `docs/decisions.md`, Delivery.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A shopper fills the bag (Priority: P1)

On a product page the shopper picks a size and fabric, or a custom size, and presses "Add to bag".
The header's "Bag (n)" count goes up and the shopper sees what was added, with a way to open the
bag or keep shopping. The bag lists each piece with its photo, name, chosen size and fabric (or
custom measurements), unit price, quantity and line total, and the subtotal. The shopper changes a
quantity or removes a piece, and the totals follow at once. The bag is still there when the
shopper comes back on the same device days later.

**Why this priority**: Nothing can be bought without a bag; it also turns today's "Add to bag"
and "Bag (0)" links, which lead to the coming-soon page, into the real thing.

**Independent Test**: Add a standard choice, a custom sofa size and the fabric samples product to
the bag; change a quantity, remove a line, close the browser and come back: the bag holds the
remaining lines with the backend's prices, and the header count matches.

**Acceptance Scenarios**:

1. **Given** a product page with a size and fabric picked, **When** the shopper presses "Add to
   bag", **Then** that choice is added with quantity 1, the header count goes up by 1, and the
   shopper sees the piece added with "View bag" and a way to keep shopping.
2. **Given** a sofa with a custom size of 242 × 100 × 85 cm priced at EGP 83,658, **When** it is
   added, **Then** the bag line shows the measurements and EGP 83,658, the price the backend works
   out, never one sent by the browser.
3. **Given** the same choice is added twice, **When** the bag is opened, **Then** it shows one line
   with quantity 2; the same sofa in two different custom sizes shows two lines.
4. **Given** a bag with lines, **When** the shopper changes a quantity or removes a line,
   **Then** the line total, subtotal and header count update without leaving the bag.
5. **Given** a bag left on a device, **When** the shopper returns within 30 days, **Then** the bag
   holds the same lines, at today's prices.
6. **Given** a piece whose price changed since it was added (a sale started or ended, the owner
   changed it), **When** the bag is opened, **Then** it shows the new price and says the price has
   changed.
7. **Given** a one-off piece that the owner set as not orderable without stock and that has sold
   out, **When** a shopper views it, **Then** it shows "Sold out" and cannot be added; if it was
   already in a bag, the bag marks it sold out and checkout cannot go on until it is removed.
8. **Given** an empty bag, **When** it is opened, **Then** it says the bag is empty with a link to
   the shop.

---

### User Story 2 - A guest checks out and pays on delivery (Priority: P1)

From the bag the shopper goes to checkout, without an account. They give their name, one mobile
(from any country) and email, and the delivery address in Egypt's usual parts: governorate, city
or area, street, building, floor, apartment and a landmark. Once the governorate is chosen, the
delivery fee of that governorate shows, once for the whole order, and the total includes it, with
the line "Includes EGP 8,535 VAT (14%)" under it. The payment choice is "Cash on delivery", with
its fixed note. The shopper places the order and lands on a confirmation page with
the order number and what happens next, and an email confirms the order within minutes.

**Why this priority**: This is the sale itself; with stories 1 and 3 it is a working shop.

**Independent Test**: With a bag holding a EGP 68,000 sofa, check out to a governorate whose fee is
EGP 1,500: the page shows delivery EGP 1,500, total EGP 69,500 and "Includes EGP 8,535 VAT (14%)";
placing the order shows the confirmation page with its number, sends the confirmation email, and
the order appears in the back office with the same lines, address and amounts.

**Acceptance Scenarios**:

1. **Given** a bag with pieces, **When** the shopper opens checkout, **Then** it asks for the
   contact (full name, one mobile, email) and the delivery address (governorate, city or area,
   street, building, floor, apartment, landmark), with the governorates in the page's language;
   there is no second mobile.
2. **Given** a shopper abroad, **When** they pick their country from the mobile's country list
   (Egypt first) and type their number, **Then** checkout accepts it, and the order, its messages
   and the delivery team use that number.
3. **Given** a governorate is chosen, **When** its delivery fee is set in the back office,
   **Then** checkout shows that fee once, whatever the order holds, and adds it to the total.
4. **Given** a EGP 68,000 sofa and a EGP 1,500 delivery fee, **When** checkout shows the total,
   **Then** it is EGP 69,500 with "Includes EGP 8,535 VAT (14%)" under it.
5. **Given** the payment choice, **When** checkout shows it, **Then** "Cash on delivery" carries
   the note "In some cases, a payment is needed to proceed with your order. If this applies to
   yours, we will call you." (Arabic: "في بعض الحالات يلزم الدفع لمتابعة الطلب. إذا كان هذا ينطبق
   على طلبك، سنتصل بك.").
6. **Given** a required field is missing or wrong (a mobile that is not a valid number, an email
   without "@"), **When** the shopper tries to place the order, **Then** nothing is placed and a
   clear message shows next to each field to fix, in the page's language.
7. **Given** all fields are valid, **When** the shopper places the order, **Then** exactly one
   order is created even if the button is pressed twice or the connection drops and the page is
   sent again, and the confirmation page shows its number.
8. **Given** the order is placed, **When** it is confirmed, **Then** the bag is empty, a
   confirmation email in the language of the checkout reaches the customer's email with the order
   number, lines, delivery address, delivery fee, total, the VAT it includes, the payment choice
   and a link to the order's page, and the team is told of the new order.
9. **Given** the backend is unavailable when the order is placed, **When** placing fails,
   **Then** the page says the order could not be placed, nothing is charged or half-created, the
   entered details stay on the page, and the shopper can try again.

---

### User Story 3 - The team receives and handles orders (Priority: P1)

The owner types each governorate's delivery fee in the back office before checkout opens. Each new
order appears in the back office's Orders list with its number, date, customer, contact, the full
Egyptian address with the landmark, every line with its size and fabric or custom measurements,
the delivery fee, the total and its VAT, the payment choice and its status. The team records the
cash paid on delivery and marks the order delivered; a cancelled order stays in the list as
Cancelled.

**Why this priority**: An order nobody can see or fulfil is not a sale; the delivery fees are what
checkout needs to work at all.

**Independent Test**: Set the fee of two governorates, place an order with a custom size to one of
them, open it in the back office: every detail matches what the customer entered and what the
confirmation email said; record the cash, mark it delivered, and the customer's order page and
email follow.

**Acceptance Scenarios**:

1. **Given** the back office, **When** the owner sets a fee for each of the 27 governorates,
   **Then** checkout charges each governorate its own fee, in whole pounds including VAT.
2. **Given** a governorate with no fee set, **When** a shopper picks it at checkout, **Then**
   checkout says delivery there cannot be booked online yet, offers WhatsApp, and does not place
   the order; a fee of 0 shows "Free".
3. **Given** a placed order, **When** the team opens it, **Then** it shows every detail of the
   order, a custom size line with its measurements, and "Cash on delivery" with the amount still to
   collect.
4. **Given** a delivered cash-on-delivery order, **When** the team records the cash and marks it
   delivered, **Then** the order shows paid and delivered, and the customer gets the delivered
   email.
5. **Given** an order, **When** the team cancels it, **Then** it stays in the Orders list as
   Cancelled, ready-to-ship stock it held comes back, and the customer gets the cancelled email.

---

### User Story 4 - A customer follows their order and can ask to cancel (Priority: P2)

Each order has its own page, opened from the link in its emails or on the confirmation page (and
from the order history for customers with an account). It shows the order number, date, status,
lines, delivery address, delivery fee, total with its VAT and how it is paid. Before the order is
delivered, the customer can press "Ask to cancel", with an optional reason; the team reviews the
request and the customer hears back by email. Each change of status is emailed.

**Why this priority**: Customers buying furniture made to order wait weeks; seeing the order and
being able to ask to cancel without phoning is what makes a premium shop feel safe.

**Independent Test**: Place an order, open its page from the confirmation email, ask to cancel it
with a reason; in the back office the request shows; accept it: the order page shows Cancelled and
the cancelled email arrives. A made-up order link shows nothing.

**Acceptance Scenarios**:

1. **Given** an order's link, **When** it is opened, **Then** the order page shows that order
   only, in the language chosen, with its current status: Placed, Delivered or Cancelled (the
   production steps between them come with the back office, feature 005).
2. **Given** a link that was changed or made up, **When** it is opened, **Then** no order shows
   and nothing tells whether such an order exists.
3. **Given** an order not yet delivered, **When** the customer presses "Ask to cancel" and sends
   it, **Then** the page says the request was sent and the team will reply, the team sees the
   request on the order, and nothing is cancelled automatically.
4. **Given** a cancellation request, **When** the team accepts or declines it, **Then** the
   customer gets an email saying so, and the order page shows the result.
5. **Given** a delivered or cancelled order, **When** its page opens, **Then** "Ask to cancel" is
   not offered; for a delivered order the page points to WhatsApp for returns (return requests
   come with feature 005).

---

### User Story 5 - A shopper uses a coupon code or gets free delivery (Priority: P2)

The owner creates coupon codes in the back office: a percentage or a fixed amount off the pieces,
with an optional end date, minimum order and limit of uses. The shopper types a code in the bag or
at checkout; the discount shows as its own line and the total and VAT follow. The owner also
creates free-delivery offers (Clarifications); when a bag meets an offer, checkout shows the
governorate's fee crossed out and "Free".

**Why this priority**: Codes are Casamia's main way to run a campaign and to thank showroom
visitors; they were placed in this feature (Adel, 15 Dec 2026).

**Independent Test**: Create a 10% code and an expired code; in a bag of EGP 47,990 the 10% code
takes off EGP 4,799 and the total and VAT update; the expired code is refused with a message and
changes nothing; the order keeps the code and the discount. Create a "textiles from EGP 5,000"
offer: a bag of throws and cushions worth EGP 6,200 gets free delivery; add a sofa and the fee
returns.

**Acceptance Scenarios**:

1. **Given** a valid 10% code and a bag of EGP 47,990, **When** the code is applied, **Then** the
   discount line shows EGP 4,799 (rounded to the pound), the subtotal after it is EGP 43,191, and
   the VAT line follows the new total.
2. **Given** a code that is unknown, ended, used up, or below its minimum order, **When** it is
   applied, **Then** the bag says why in the page's language and the prices do not change.
3. **Given** an applied code, **When** the shopper removes it or the bag no longer meets its
   minimum, **Then** the discount goes and the totals return.
4. **Given** an order placed with a code, **When** the team and the customer look at it, **Then**
   both see the code and the amount it took off, and the code's uses go up by one.
5. **Given** a bag with a EGP 68,000 sofa and an armchair on sale at EGP 40,792 (15% off
   EGP 47,990), **When** a 10% code is applied, **Then** it takes EGP 10,879 off both pieces, sale
   price included, and with EGP 1,500 delivery the total is EGP 99,413, "Includes EGP 12,209 VAT
   (14%)".
6. **Given** an offer "free delivery on Textiles from EGP 5,000" and a bag of throws and cushions
   worth EGP 6,200 to Alexandria (fee EGP 1,500), **When** checkout shows the total, **Then** the
   fee shows crossed out and "Free", the total is EGP 6,200 and "Includes EGP 761 VAT (14%)".
7. **Given** the same offer and a bag of a EGP 68,000 sofa and EGP 5,400 of throws, **When**
   checkout shows the total, **Then** the offer does not apply (the sofa is not a textile), the fee
   is EGP 1,500 and the total EGP 74,900.
8. **Given** an offer "free delivery from EGP 50,000" and a bag of EGP 52,000 with a 10% code,
   **When** checkout shows the total, **Then** the pieces after the code (EGP 46,800) are below the
   minimum, so the fee applies.
9. **Given** an offer with a code, governorates or dates, **When** the code is missing, the
   governorate is not listed or the date is outside them, **Then** the offer does not apply; an
   offer that stops applying while the shopper is at checkout is handled as a price change.

---

### User Story 6 - A customer opens an account (Priority: P2)

A customer signs in from the header's "Account" link with their email: the shop emails them a
link that signs them in. Signed in, they see their orders, newest first, with each order's page;
their saved addresses; and checkout fills in their contact and a saved address. Orders they placed
as a guest with the same email appear in their history. They can sign out. Signing in with a
mobile, by a code on WhatsApp, comes once Casamia's Meta WhatsApp account is ready (Clarifications).

**Why this priority**: The account is optional (guest checkout always works) but order history,
saved addresses and the wishlist need it.

**Independent Test**: Sign in as a new customer with the emailed link, place an order, sign out
and in again from another device: the order is in the history, the address is saved, and the next
checkout fills it in.

**Acceptance Scenarios**:

1. **Given** a shopper with no account, **When** they ask to sign in with their email and open
   the link the shop emails them, **Then** they are signed in and an account is made for them;
   there are no passwords.
2. **Given** a sign-in link that has expired, was already used, or was changed, **When** it is
   opened, **Then** it signs nobody in and offers to send a new link.
3. **Given** a signed-in customer, **When** they open their account, **Then** they see their
   orders newest first with number, date, status and total, each opening its order page.
4. **Given** a signed-in customer at checkout, **When** the page opens, **Then** their name,
   mobile, email and default address are filled in and can be changed; a new address can be saved
   for next time.
5. **Given** a customer who placed guest orders with an email, **When** they sign in with that
   email, **Then** those orders appear in their history.
6. **Given** a signed-in customer on two devices, **When** they add a piece to the bag on one,
   **Then** the bag on the other holds it too.

---

### User Story 7 - A signed-in customer keeps a wishlist (Priority: P3)

On a product page a signed-in customer saves the piece to their wishlist, and removes it again.
The wishlist in their account shows each saved piece with its photo, name and price from today,
and opens its page. A guest who tries to save a piece is asked to sign in, and the piece is saved
once they have.

**Why this priority**: Furniture is a slow purchase; saving pieces brings customers back, but the
shop works without it.

**Independent Test**: Signed in, save two pieces, remove one, sign in on another device: the
wishlist holds the remaining piece; as a guest, saving asks to sign in and then saves it.

**Acceptance Scenarios**:

1. **Given** a signed-in customer on a product page, **When** they save the piece, **Then** the
   page shows it saved and it appears in their wishlist; saving it again removes it.
2. **Given** a wishlist, **When** it is opened, **Then** each piece shows today's price, and a
   piece the owner hid or deleted no longer shows.
3. **Given** a guest, **When** they press save, **Then** they are asked to sign in, and the piece
   is saved after signing in.

---

### User Story 8 - The newsletter saves sign-ups (Priority: P3)

The footer's newsletter, which today checks the email and thanks the visitor but keeps nothing,
saves each sign-up and sends a welcome email in the visitor's language, with a link to
unsubscribe. The owner sees and exports the list in the back office.

**Why this priority**: This is the first feature that sends email, and the newsletter was promised
to become real with it (`docs/decisions.md`, Customers); it does not block buying.

**Independent Test**: Sign up from the footer in Arabic: the welcome email arrives in Arabic, the
owner sees the address in the list; signing up again keeps one entry; the unsubscribe link takes it
off the list.

**Acceptance Scenarios**:

1. **Given** a valid email, **When** a visitor subscribes, **Then** it is saved with the language
   of the page and the date, the footer thanks the visitor, and a welcome email follows.
2. **Given** an email already on the list, **When** it is sent again, **Then** the visitor sees
   the same thank-you and the list still holds it once.
3. **Given** a welcome email, **When** its unsubscribe link is opened, **Then** the address comes
   off the list and the page confirms it.
4. **Given** the back office, **When** the owner opens the newsletter list, **Then** they see each
   address with its language and date, and can download the list.

---

### User Story 9 - A customer reviews a delivered piece (Priority: P3)

On the page of a delivered order, each piece has "Write a review". The customer writes their text
and the name to show, and sends it; it waits for the team's approval in the back office's Reviews
page, which feature 002 built. The delivered email invites the review.

**Why this priority**: Reviews only come from verified buyers with a delivered order; feature 002
built where they are kept, approved and shown, and needs this form to receive real ones.

**Independent Test**: Mark an order delivered, open its page, write a review of one piece: it shows
as waiting in the back office's Reviews page; once approved it shows on the product page; the same
piece in the same order cannot be reviewed twice.

**Acceptance Scenarios**:

1. **Given** a delivered order, **When** its page opens, **Then** each piece in it offers "Write a
   review", and pieces already reviewed from that order say so instead.
2. **Given** the review form, **When** the customer sends a text of 10 to 2,000 characters with a
   name to show of up to 60, **Then** it is saved as waiting, linked to the product and the order,
   in the language the customer wrote it in, and the page thanks them and says it will show once
   approved.
3. **Given** an order not delivered, **When** its page opens, **Then** no review can be written.

---

### Edge Cases

- Two tabs change the same bag: each shows the bag as the backend has it after the last change; a
  line removed in one tab does not come back from the other.
- A piece is hidden or deleted by the owner while it is in a bag: the bag says it is no longer
  available and checkout cannot go on until it is removed.
- A custom size whose product loses its size rule, or whose measurements are now outside the rule's
  limits: the bag line says the size can no longer be ordered online and offers WhatsApp.
- The price changes between opening checkout and placing the order: the order is not placed; the
  page shows the new total and asks the shopper to place it again.
- A sale or coupon ends while the shopper is at checkout: the same as a price change.
- The owner changes a governorate's fee after a shopper chose it: the new fee shows before the
  order is placed; a placed order keeps the fee it was placed with.
- Ready-to-ship stock runs out between adding and placing: pieces orderable without stock are made
  to order and show the product's lead time; a one-off piece blocks the order with "Sold out".
- A mobile typed with spaces, a leading 0, "+20" or "0020", or Arabic digits: it is understood as
  the same Egyptian number; the field keeps digits only, as in the booking drawer. A number from
  another country is checked by its length, as in the booking drawer (8 to 15 digits with the
  country code, and a length that country uses).
- Very long names, streets or landmarks in either language wrap without breaking the layout or
  scrolling sideways at 375 px.
- A quantity typed as 0 removes the line; a quantity above what one line may hold (99) is refused
  with a message.
- The confirmation email cannot be sent (the email service is down): the order is still placed,
  the confirmation page still shows, and the email is sent again automatically later.
- A customer opens an order link in the other language: the page shows in the language of the
  address bar; emails go in the language of the checkout.
- A coupon that would make the pieces cost less than zero takes off at most their price; delivery
  is never discounted by a code, only made free by a free-delivery offer.
- Several free-delivery offers fit a bag: delivery is free; nothing is added up.
- The back office has no fee for any governorate (before the owner sets them): checkout says
  online orders are not open yet and offers WhatsApp.
- Reduced motion: the "added to bag" confirmation and any new panel appear without animation.

## Requirements *(mandatory)*

### Functional Requirements

**Bag**

- **FR-001**: A shopper MUST be able to add a product's chosen standard choice (size, fabric and
  other options) to the bag from its product page, and a custom size where the product has a size
  rule, with a quantity of 1; this replaces the link to the coming-soon page.
- **FR-002**: Every price in the bag MUST be worked out by the backend: a standard choice's price
  (its sale price while a sale runs), a custom size's price from its size rule, rounded to the
  nearest pound; a price sent by the browser MUST never be used.
- **FR-003**: Adding a choice already in the bag MUST raise that line's quantity; the same product
  in a different custom size MUST be its own line; a custom size line MUST keep its measurements
  and the size rule it was priced by.
- **FR-004**: The bag MUST show each line's photo, name, chosen options or custom measurements,
  unit price, quantity and line total, and the subtotal, in the page's language; quantities MUST be
  whole numbers from 1 to 99, a quantity of 0 removing the line.
- **FR-005**: The header's "Bag (n)" MUST count the pieces in the bag (the sum of quantities) and
  open the bag; this replaces the link to the coming-soon page.
- **FR-006**: The bag MUST be kept for at least 30 days on the device it was made on, and for a
  signed-in customer on every device they sign in on.
- **FR-007**: When a line's price has changed since it was added, the bag MUST show the new price
  and say that it changed.
- **FR-008**: A choice that cannot be ordered without stock and has none MUST show "Sold out" and
  MUST NOT be addable; a line that becomes unavailable (sold out, hidden or deleted product, custom
  size no longer allowed) MUST be marked in the bag and MUST block checkout until removed.

**Checkout**

- **FR-009**: Checkout MUST work without an account, and MUST ask for: full name, one mobile and
  email; and the delivery address: governorate (a list of all 27 governorates, in the page's
  language; one without a fee cannot be ordered online, FR-011), city or area, street, building,
  floor, apartment and landmark. Floor, apartment and landmark MAY be left empty; every other field
  is required. The one mobile MUST serve the order, its messages and the delivery team; checkout
  MUST NOT ask for a second one.
- **FR-010**: The mobile MAY be from any country and MUST be checked as in the booking drawer: a
  country code list with Egypt first and picked, then the short list and "Other countries"; digits
  only as typed or pasted (Arabic digits become Western ones); an Egyptian mobile understood with
  or without its leading 0, "20" or "0020"; a number from another country checked by its length
  (8 to 15 digits with the country code, and a length that country uses); and one message for a
  wrong number: "Please enter a valid mobile number."
- **FR-011**: Once a governorate is chosen, checkout MUST show its delivery fee, charged once per
  order whatever the order holds, and MUST add it to the total; a fee of 0 MUST show as "Free"; a
  governorate with no fee set MUST NOT be orderable online and MUST offer WhatsApp.
- **FR-012**: Checkout MUST show the lines, any coupon discount, the delivery fee and the total,
  and under the total "Includes EGP {vat} VAT (14%)", the VAT the total includes rounded to the
  pound (EGP 68,000 + EGP 1,500 → "Includes EGP 8,535 VAT (14%)"); the order MUST keep the exact
  VAT.
- **FR-013**: Checkout MUST offer "Cash on delivery" with the fixed note of `docs/decisions.md`
  (Orders and money 1), and nothing else until online payment arrives with feature 004.
- **FR-014**: Placing an order MUST check, at that moment, every price, the coupon, the delivery
  fee and every line's availability against the backend; if any changed, the order MUST NOT be
  placed and the page MUST show what changed and the new total.
- **FR-015**: Placing an order MUST create exactly one order, even when the shopper presses twice
  or sends the page again after a dropped connection.
- **FR-016**: A placed order MUST be a real order in the back office from that moment (not a
  draft), under one order number, holding: date, contact, delivery address, every line with its
  options or custom measurements and the rule that priced it, unit prices, any coupon and its
  amount, delivery fee, total, the exact VAT, the payment choice, the language of the checkout
  and its status.
- **FR-017**: After placing, the shopper MUST see a confirmation page with the order number, what
  happens next (made-to-order pieces are made before delivery; for cash on delivery the team may
  call), and the link to the order's page; the bag MUST be empty.
- **FR-018**: Ready-to-ship stock MUST go down when an order is placed and come back when the order
  is cancelled; pieces orderable without stock MUST be accepted as made to order.

**Orders in the back office**

- **FR-019**: The owner MUST be able to set, change and remove a delivery fee for each of the 27
  governorates in the back office, in whole pounds including VAT.
- **FR-020**: The team MUST see every order in the back office's Orders list, with filters by
  status, and open each to see everything FR-016 lists.
- **FR-021**: The team MUST be able to record a cash payment taken on delivery (the order then
  shows paid), mark an order delivered, and cancel an order; a cancelled order MUST stay in the
  list as Cancelled.
- **FR-022**: The team MUST be told of each new order and each cancellation request by email, at
  an address set in the back office.
- **FR-023**: The team MUST be able to accept or decline a cancellation request on the order;
  nothing MUST be cancelled without the team.

**Following an order**

- **FR-024**: Every order MUST have its own page, reached by a private link in its emails and on
  its confirmation page, that cannot be guessed from the order number; a wrong link MUST show no
  order and MUST NOT tell whether an order exists.
- **FR-025**: The order page MUST show the order number, date, status (Placed, Delivered,
  Cancelled; a pending cancellation request shown as such), lines, delivery address, delivery fee,
  any coupon, total with its VAT, and how it is paid with what is still to pay.
- **FR-026**: Before delivery, the order page MUST offer "Ask to cancel" with an optional reason;
  the request MUST reach the team (FR-022, FR-023) and the page MUST say it was sent.
- **FR-027**: The customer MUST get an email, in the language of the checkout, when the order is
  placed, when a cancellation request is received, accepted or declined, when the order is
  cancelled, and when it is delivered (with an invitation to review the pieces); each email MUST
  carry the order number and the link to the order's page.
- **FR-028**: An email that cannot be sent MUST be sent again automatically later, and MUST NEVER
  stop or undo the order it is about.

**Coupon codes**

- **FR-029**: The owner MUST be able to create, change, end and delete coupon codes in the back
  office: a percentage or a fixed amount off the pieces, with an optional end date, minimum order
  and limit of uses.
- **FR-030**: A shopper MUST be able to apply one code in the bag or at checkout, and remove it;
  the code MUST apply to every piece in the bag at the price the bag shows, sale prices included
  (Clarifications); the discount MUST show as its own line, rounded to the nearest pound, and MUST
  never take off more than the pieces cost or touch the delivery fee.
- **FR-031**: An unknown, ended, used-up or below-minimum code MUST be refused with the reason in
  the page's language, and MUST change no price.
- **FR-032**: An order MUST keep its code and the amount it took off, and a code's uses MUST count
  placed orders only.
- **FR-046**: The owner MUST be able to create, change, end and delete free-delivery offers in the
  back office, each with optional conditions: a minimum order, the governorates it covers, start
  and end dates, a code, and the categories or collections whose pieces it covers (a category
  covers its sub-categories).
- **FR-047**: An offer MUST make the delivery fee free only when all its conditions hold: the
  pieces after any coupon discount reach its minimum; the governorate is one it covers; today is
  within its dates; its code is applied, if it has one; and, if it names categories or
  collections, every piece in the bag is from them. When several offers fit, delivery is free.
  Checkout MUST show the fee crossed out and "Free", and the order MUST keep the offer and the fee
  it waived.
- **FR-048**: An offer without a code MUST work together with a coupon code; an offer with a code
  MUST count as the order's one code (FR-030).

**Accounts and wishlist**

- **FR-033**: Customers MUST be able to sign in without a password, with a link the shop emails
  them; an account MUST be made the first time they do. A sign-in link MUST work once, for 30
  minutes, and only for the email it was sent to; an expired, used or changed link MUST sign nobody
  in and MUST offer a new one. Signing in with a mobile (a code on WhatsApp) is added once the Meta
  WhatsApp account is ready (Clarifications).
- **FR-034**: A signed-in customer MUST see their order history, newest first, each order opening
  its page, including guest orders placed with the same email.
- **FR-035**: A signed-in customer MUST be able to save, change and delete delivery addresses and
  pick a default; checkout MUST fill in their contact and default address.
- **FR-036**: A signed-in customer MUST be able to save a product to their wishlist from its page,
  remove it, and see the wishlist in their account with today's prices; hidden or deleted products
  MUST drop out of it. A guest who tries to save MUST be asked to sign in, and the piece MUST be
  saved after they do.
- **FR-037**: A customer MUST be able to sign out; the header's "Account" link MUST lead to sign in
  or to the account, replacing the link to the coming-soon page.

**Newsletter**

- **FR-038**: The footer's newsletter MUST save each new email once, with the page's language and
  the date, and send a welcome email in that language with an unsubscribe link; signing up again
  MUST show the same thank-you and keep one entry.
- **FR-039**: The unsubscribe link MUST take the address off the list and confirm it on a page.
- **FR-040**: The owner MUST see the newsletter list (address, language, date) in the back office
  and be able to download it.

**Reviews from delivered orders**

- **FR-041**: The page of a delivered order MUST offer "Write a review" for each of its products not
  yet reviewed from that order; the form takes the text and the name to show, and the saved review
  MUST be waiting, linked to the product and the order, in the language it was written in.
- **FR-042**: A product MUST be reviewable at most once per order, only once that order is
  delivered.

**For every new page and message**

- **FR-043**: The bag, checkout, confirmation, order, account, wishlist, sign-in and unsubscribe
  pages, and every email, MUST work in English and Arabic, right to left in Arabic, with prices as
  "EGP 68,000" / "68,000 ج.م" in Western digits.
- **FR-044**: Every new page MUST follow the approved design direction, each look picked by Adel
  from samples before it is built, and every new text MUST have Adel's answer on whether it is fixed
  in code or editable in the back office, recorded in `docs/content-model.md`.
- **FR-045**: The bag, checkout, order and account pages MUST NOT be indexed by search engines, and
  MUST show no other customer's data.

### Key Entities *(include if feature involves data)*

- **Bag**: the pieces a shopper means to buy, kept for 30 days on a device and with a signed-in
  customer's account; its lines, any coupon code and, at checkout, the contact and delivery
  address.
- **Bag line**: a product's standard choice, or a product with custom measurements and the size
  rule that prices them; quantity; the unit price the backend worked out.
- **Order**: one purchase from the moment it is placed, under one order number: date, contact
  (name, one mobile from any country, email),
  delivery address, lines, any coupon and its amount, delivery fee, total, exact VAT, payment
  choice and what is still to pay, language, status (Placed, Delivered, Cancelled) and its private
  link.
- **Order line**: what was bought and at what price, frozen when the order is placed: product,
  choice or custom measurements with the rule that priced them, quantity, unit price.
- **Delivery address**: governorate, city or area, street, building, floor, apartment, landmark;
  kept on the order with the order's one mobile, and saved on the account when the customer asks.
- **Delivery fee**: one amount for each of the 27 governorates, in whole pounds including VAT, or
  none (not orderable online).
- **Coupon code**: the code, a percentage or fixed amount off the pieces, optional end date,
  minimum order and limit of uses, and the uses so far.
- **Free-delivery offer**: optional minimum order, governorates, start and end dates, code, and
  categories or collections; the orders it made free.
- **Cancellation request**: an order, the date, an optional reason, and the team's answer
  (waiting, accepted, declined).
- **Customer account**: name, email (proved by its sign-in link), mobile, saved addresses with a
  default, order history, wishlist; no password.
- **Wishlist**: a signed-in customer's saved products.
- **Newsletter sign-up**: an email, its language, the date, and whether it unsubscribed.
- **Review** (feature 002): now written by customers from a delivered order.

How each is stored is a data model decision for Adel, shown with options during planning.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time shopper on a mid-range phone goes from a full bag to a placed
  cash-on-delivery order in under 3 minutes.
- **SC-002**: Every amount comes out exactly, the same in the bag, at checkout, on the
  confirmation page, the order page, the email and the back office: EGP 68,000 sofa + EGP 1,500
  delivery → total EGP 69,500, "Includes EGP 8,535 VAT (14%)"; custom sofa 242 × 100 × 85 cm →
  EGP 83,658; 10% code on EGP 47,990 → EGP 4,799 off, EGP 43,191; 15% off sale on EGP 47,990 →
  EGP 40,792; 10% code on that sale piece and a EGP 68,000 sofa → EGP 10,879 off, with EGP 1,500
  delivery a total of EGP 99,413, "Includes EGP 12,209 VAT (14%)"; textiles of EGP 6,200 with a
  "textiles from EGP 5,000" offer → delivery free, total EGP 6,200, "Includes EGP 761 VAT (14%)".
- **SC-003**: In 100% of test cases, a price, coupon or fee sent by the browser instead of the
  backend's is ignored, and the order holds the backend's amounts.
- **SC-004**: Pressing "Place order" twice, or sending it again after a dropped connection, makes
  exactly one order in 100% of test cases.
- **SC-005**: 95% of confirmation emails reach the customer within 2 minutes of placing the order;
  every email the service could not send is sent later.
- **SC-006**: A new order shows in the back office within 1 minute, with every detail the customer
  entered.
- **SC-007**: The owner sets the delivery fees of all 27 governorates in under 10 minutes.
- **SC-008**: Every missing or invalid checkout field is caught before the order is placed, with a
  message next to that field, in 100% of test cases, in both languages.
- **SC-009**: A made-up or changed order link shows no order in 100% of test cases.
- **SC-010**: At 375, 768, 1440 and 2560 px, in both languages, no new page scrolls sideways; the
  automated accessibility audit finds zero serious or critical issues on every new page and open
  panel; a keyboard alone completes the whole purchase with a visible focus mark.
- **SC-011**: The bag and checkout pages show their content within 2.5 s on a mid-range phone over
  4G.
- **SC-012**: Adel approves the bag, checkout, confirmation, order, account and wishlist pages from
  samples, then on the built site in both languages on his phone and his 2560 px screen.

## Assumptions

- Features 001 and 002 are merged and staging runs with the example catalogue; the header,
  footer, product pages, custom size pricing, sale prices, VAT setting and the Reviews page carry
  over unchanged except where this spec says.
- **Paying online** (cards, Apple Pay, wallets and installments through Paymob) is feature 004;
  until then checkout offers cash on delivery only, and "Pay online" is added in the same place by
  004 (`docs/phases.md`: 003 works on its own, orders land in the back office's Orders list). The
  "Request payment" button for cash-on-delivery orders is also 004.
- **The email is required at checkout**: until WhatsApp messages exist, email is how the customer
  hears about the order and gets its link.
- **Free delivery**: a governorate's fee of 0 is free for every order; otherwise delivery is free
  when a free-delivery offer the owner set fits the bag (FR-046 to FR-048, Clarifications).
- **Coupon codes** apply to the prices in the bag as they are, sale prices included (Adel,
  Clarifications); one code per order; codes never discount delivery.
- **Quantities**: 1 to 99 per line; pieces orderable without stock are made to order, as in
  feature 002.
- **Order statuses** in this feature are Placed, Delivered and Cancelled, with payment shown as to
  pay on delivery or paid; production steps (in production, quality check, ready) and delivery
  scheduling come with feature 005 and fit between Placed and Delivered.
- **Payments before delivery** (at the showroom, part payments, the payment the cash-on-delivery
  note may call for) and refunds are decided with feature 004 (Clarifications); in this feature the
  team records only the cash taken on delivery, so an order shows its whole total as still to pay
  until then.
- **The team's notifications** go by email to one address set in the back office; staff roles come
  with feature 005.
- **The newsletter** sends only the welcome email from the site; the monthly newsletter itself is
  sent from an email tool the owner chooses, using the downloaded list.
- **Order emails** are sent by the email service chosen in `docs/decisions.md` (Resend, or SES),
  from an address on the shop's domain once it is bought; staging sends from a test address.
- Guest orders link to an account only through the same email, proved by its sign-in link.
- **WhatsApp**: sign-in codes and order updates on WhatsApp come once Casamia's Meta WhatsApp
  Business account is set up (Clarifications); until then every customer message is an email.
- The checkout's governorate list holds all 27 governorates, in the order of the seeded list,
  with their Arabic names; one without a fee shows WhatsApp instead of the order button (FR-011).

**Out of scope for this feature**: paying online through Paymob, "Request payment", payments taken
before delivery (at the showroom, part payments) and refunds (004); production stages, delivery
scheduling and courier tracking, consultation bookings, staff roles, return requests and reports
(005); policy pages (payment, cancellation, returns, privacy, terms), the cookie notice and
analytics (006); abandoned bag reminders, gift cards, an installment line under prices.
