# Admin customisations

Admin widgets and routes go here. Phase 5 adds the category and collection photo widget (D2).

## Catalogue (feature 002)

The owner's guide to the catalogue settings, extended as each phase of feature 002 adds a page
or panel (`specs/002-catalogue/data-model.md`).

Panel designs Adel picked from samples on 16 Dec 2026
(https://claude.ai/artifact/JeH4EvZ9Kwa8CavQsYUJxZ):

- "Casamia details" (D7): option A, in the right column of a product's page.
- "Photo descriptions" (D8): option A, one row per photo. Medusa has no place directly under its
  Media card, so the panel is at the end of the page's main column.
- Fabric photo (D9) and the tag's "Shop filter" (D10): as shown.

### A product's page

- **Casamia details** (right column): how it is sold (below), the lead time in weeks (0–52, shown
  while a piece is not ready to ship), the delivery (furniture: delivered and installed by Casamia's team; parcel:
  delivered by courier) and the care notes. Arabic care notes are typed in the translation
  editor, like the name.
- **Photo descriptions** (at the end of the page): one row per photo with its English and Arabic
  description, read aloud to people who cannot see it. Left empty, the product's name is used.
- Prices are whole pounds and include VAT; a price with piasters is refused.
- A product is published only with a photo, an English name and a price on every choice.
- **How it is sold** (Adel, 25 Dec 2026), one choice for each product:
  - **Made to order**: every size and colour can always be ordered, also with none in stock
    ("Allow backorder" is ticked for you). Untick it on one size or colour for a one-off piece that
    cannot be made again.
  - **Sold from stock**, for textiles, tableware and decor: a size or colour shows "Sold out" when
    its stock reaches 0, and nobody can order more than there are. Saving it unticks "Allow
    backorder" on every size and colour, and does the same for ones you add later. Then **type how
    many you have straight away**: Inventory, open the piece, Manage locations, tick Workshop, and
    type the number, with the ones already ordered and not delivered yet included. Until then it is
    sold out, and a customer paying online at that moment gets their money back instead of the piece.
    A product with custom sizes can't be sold from stock.
  - Leave **Managed inventory** ticked, as the shop ticks it on every new size and colour: orders
    keep their pieces with it. If it was unticked and an order is open, the panel asks you to deliver
    or cancel that order before it switches.
- **A stock number below zero** on the Inventory page is harmless for a made-to-order piece: it was
  delivered without its stock being typed. Typing the real number replaces it.

### Custom sizes

Designs Adel picked from samples on 17 Dec 2026 (task T073,
https://claude.ai/artifact/1cA5eAsfqucM7mJUJUpa36): the rules are a list with a side panel to edit
(A), and each product picks its rule in a panel under "Casamia details".

- **Custom size rules** (a page of its own in the menu): each rule has a name only you see, what
  the customer sets (length, width and height for sofas; width and length for mattresses), how the
  price is worked out, and the smallest and biggest size of each side in whole cm. A sofa's width is
  its depth, front to back. A change applies at once to every product that uses the rule. A rule
  in use cannot be deleted; the list says how many products use it.
- **Custom size rule** (on a product's page): pick a rule, or None to sell the standard sizes only.
  Every size of the product needs its length, width and (for sofas) height first: open each size
  under Variants and type them in Attributes. If one is missing, nothing is saved and the panel
  names the sizes. It also refuses two sizes that measure the same but have different prices, and
  one size typed with different measurements in two fabrics.
- **Adding a size later**: Medusa's form for a new variant has no measurements. Add it, then open it
  and type them. Until then custom prices do not count it, and the panel names it.
- The price of a custom size follows this product's own sizes, in the same fabric, and the sale's
  prices while a sale is on.

### Fabrics (D9)

Fabrics are one shared product option, "Fabric", in Settings → Product options. The seed adds it
once, with no fabrics in it. The store remembers it by its id, so it may be renamed (for example
"Fabrics" or "Upholstery") without losing the fabric photos.

- Add a fabric: open the Fabric option and add a value; the value's name is the fabric's name.
- Arabic name: the translation editor, like product names.
- Photo and its English and Arabic descriptions: the photo panel on the fabric's page.
- A product offers fabrics by adding the Fabric option and ticking the fabrics it comes in.
  Medusa makes one choice (variant) per size × fabric, each with its own price.

### Colours and materials (D10)

The shop's colour and material filters list product tags. Each tag has a kind, Colour or
Material, picked in the panel on the tag's page; a tag without a kind is not shown as a filter.
Tag each product with all its colours and materials: a sofa offered in green velvet and beige
linen gets Green, Beige, Velvet and Linen. Arabic tag names come from the translation editor.

### Fabric swatches (D16)

Swatches are a normal product with the web address (handle) `fabric-swatches` and the Fabric
option. Its price is the swatch price; 0 makes swatches free. Product pages with fabrics link to
it while it is published. Keep that exact handle: another one breaks the link.

Designs Adel picked from samples on 16 Dec 2026 (task T035,
https://claude.ai/artifact/Pi3Nrw3kpPbsbJbHeUrVUq):

- "Shop order" (D11): option A, a list.
- "% off" (D13): option A, the pieces are chosen in the panel. Medusa adds a piece to a price list
  only when a price is typed for it, so the panel lists every product instead of only the list's.

### Collections (D12)

Products → Collections. A collection has a name (Arabic from the translation editor) and its pieces;
a piece is in one collection at most. Its **Photo and homepage** panel, at the end of the page, sets:

- the photo its page opens with, and its English and Arabic alt text;
- the homepage section: **Picked for you** (its first four pieces in the Shop order; mark one
  collection only) or **Large photo** (a large photo right after Picked for you, once it has a photo
  and a published piece; Adel, 17 Dec 2026, option A);
- its place in the order, for the large photos: lower numbers first, empty ones at the end by name;
- whether it is hidden from the shop: its page then answers "not found".

### Looks (D14)

"Shop the look": room photos with a pin on each piece, on a page of their own ("Looks" in the menu).
The list shows each look's pieces, its pins and whether the shop shows it. Drag a row, or use Move up
and Move down in its menu; the new order is saved at once. The first look shown is also the photo of
the homepage's banner.

Add a look, or Edit, opens a full window (option A, Adel, 17 Dec 2026,
https://claude.ai/artifact/LH2tPy8bxetSBet5oNzdNw):

- Upload a room photo, wider than it is tall. The shop shows every look 16:9, cut from the middle;
  the window shows exactly that part.
- Click where a piece stands and pick the product. With the keyboard: Add a pin, then the arrow keys
  (Shift for finer steps), and Delete to remove it.
- A set sold as one product, such as a table with its chairs: put a pin on each part and pick the same
  product each time. It is first in the list, under "Already in this look". In the shop its pins light
  up together, with one card and one price, and it counts as one piece. A single pin works too.
- A look shows once it has a photo and a pin on a published product. A deleted product's pins go with
  it.
- The room is kept with the look; nothing in the shop uses it yet.

### Reviews (D15)

A page of its own in the menu, "Reviews" (option A, Adel, 19 Dec 2026,
https://claude.ai/artifact/VdRa5fS2j9DACuk1Xbquy1). Three tabs, Waiting, Approved and Rejected, each
with its count; each row shows the review in the language it was written in, the name and date, the
product and the order it came from (both links), and its buttons:

- **Approve** or **Reject**. Only approved reviews show in the shop, on their product's page, newest
  first, within 5 minutes. A rejected review can still be approved later; a review never goes back
  to Waiting.
- **On homepage** (approved reviews only): the homepage's reviews are the approved ones switched on
  here. Until one is, it keeps its placeholders. Rejecting a review takes it off the homepage.

Customers write reviews from a delivered order's page: "Write a review" under each piece, once
per piece per order, with the name to show (it starts as the first name and the last name's
initial, "Mona H."). The "Order delivered" email links to each piece's form. A new review waits
here for Approve or Reject. The placeholder catalogue also adds sample reviews of the Nile sofa
and the Marsa mattress, each from a sample order of its own (sample-review@casamia.test, in
Orders); they say they are samples. Deleting a product deletes its reviews.

### Shop order (D11)

A page of its own in the back office menu, "Shop order". It lists every product, one row each:
its place, photo, name, category and status. Drag a row, or use Move up and Move down (the
keyboard works too), then Save. Every shop page (All pieces, categories, collections, the sale,
and ties in search) lists its pieces in this order. A new product goes to the end until it is
placed. The shop follows within 5 minutes.

### Sales (D13)

A sale is a Medusa price list of type Sale (Pricing), with an optional start and end date. On
its page, the "% off" panel lists every product, with a search: tick the pieces on sale, type the
percentage (1 to 90) and Apply. Every size and fabric of each ticked piece gets its sale price in
this list: the regular price less the percentage, rounded to the nearest pound (15% off 47,990 is
40,792). Pieces left unticked keep their prices. Any price can still be changed by hand under the
list's products. While the list is active, the shop shows the sale price with the regular price
struck through, and the piece is on the Sale page.

## Orders (feature 003)

The owner's guide to selling, extended as each phase of feature 003 adds a page or panel
(`specs/003-cart-checkout/data-model.md`): the delivery fees, the team's email, the "Casamia
order" panel, codes and offers, and the newsletter list.

The bag (PR 1) adds nothing to the back office. Shoppers' bags are Medusa carts; nothing needs
setting for them. Prices in the bag are the shop's prices, worked out again whenever a bag opens,
so a price the owner changes shows there at once, with a note that it changed.

Designs Adel picked from samples on 22 Dec 2026 (tasks T027, T028,
https://claude.ai/artifact/FdWrUhtRwVCRyhQMF9N8kQ): A for each.

- "Delivery fees": option A, one table with one Save.
- "Casamia order" (D17, D25): option A, in the main column under Medusa's order summary.
- "Casamia settings" (D24) and the team's "New order" email: as shown.

Accounts (PR 5) add no page of their own either. A customer who signs in with an emailed link
shows in Medusa's own **Customers** list as registered, with their saved addresses and orders;
there is no password to reset. A guest buyer shows there too, as a guest, and their orders join
their account if they later sign in with the same email. Wishlists belong to the customers and
are not shown in the back office.

### Delivery fees (D18)

A page of its own in the menu, "Delivery fees": the 27 governorates, each with its English and
Arabic name and one box for its fee, in EGP including VAT, whole pounds from 0 to 100,000. Type
the fees and press Save once; the page says how many governorates have a fee.

- **Empty**: delivery there can't be booked online; checkout offers WhatsApp instead.
- **0**: free delivery; checkout shows "Free".
- One fee for each order, whatever it holds.
- Save makes or changes one shipping option per governorate ("Delivery, Alexandria") in Medusa's
  Locations & Shipping. Emptying a box turns that option off in the store instead of deleting it,
  so orders already placed there can still be marked delivered; a fee typed again turns it back
  on. Change fees here, not there, and don't delete these options.
- A new fee shows in checkout at once. An order already placed keeps the fee it was placed with.

### Casamia settings (D24)

A panel on the Store page (Settings → Store). **Save** changes only what you changed on it.

- **Email for orders**: new orders, cancellation requests, requested payments and consultations are
  emailed to this address. Empty: the owner's account email.
- **Share to ask for (%)**: what "Request payment" fills in, 1 to 100. Empty: 30. The team can change
  the amount on each order.
- **Days a payment link works**: 1 to 30. Empty: 7. A link works until the end of its last day.
- **Consultations at the same time**: 1 to 20. Empty: 1. See Consultations below.

### An order's page

Medusa's own order page shows the pieces, totals, payment and customer. Its address card shows
the street, city and governorate only. The **Casamia order** panel, under Medusa's summary, adds:

- its stage, the button to the next one and the timeline of its moves (see "Stages and the workshop's
  list");
- the delivery day (see "Deliveries");
- the whole delivery address: street, building, floor, apartment, city or area, governorate and
  landmark;
- the mobile;
- the checkout's language (the customer's emails follow it);
- each custom size line's measurements and the rule that priced it;
- the payments: every one with its way, day and amount, then the order's total, what is paid and
  what is still to pay (see "Recording a payment", under Payments);
- the delivery: not delivered yet, or the day it was delivered or cancelled.

Cash on delivery orders are "Authorized" in Medusa until they are paid in full. Until then Medusa's
own "Total pending" shows the whole order; the panel's **Still to pay** is the amount left.

**Changing an order with Medusa's own buttons.** What they save is checked, so that the order's page, the
panel and the emails go on working:

- **Edit** on the address or the email takes what checkout would take: a name, a mobile number, an email and
  the city and street. Type the governorate by its name, in English or Arabic: Cairo, Giza, Alexandria,
  Qalyubia, Dakahlia, Sharqia, Gharbia, Monufia, Beheira, Kafr El Sheikh, Damietta, Port Said, Ismailia,
  Suez, North Sinai, South Sinai, Red Sea, Matrouh, Faiyum, Beni Suef, Minya, Asyut, Sohag, Qena, Luxor,
  Aswan or New Valley.
- The box "Apartment, suite, etc." changes the **apartment**. It is always empty when you open the form:
  leave it so to keep the one there is. The building, floor and landmark have no box and stay as they were;
  a changed building is written with the street.
- **Edit order** (the owner's) takes 1 to 99 of each piece, prices in whole pounds, and no more off a piece
  with a code than it costs. Otherwise it says so, and nothing changes until it is put right.
- **A code is not worked out again by an edit.** What it took off each piece when the order was placed stays,
  also with fewer of that piece, and a piece added gets nothing off.
- **A payment you asked for** ends by itself when an edit leaves less to pay than it asks for. Ask for a new
  one on the panel.
- **An order already delivered** can't be edited: place a new order for what they want to add. While an edit is
  open, the order can't be marked delivered: confirm or cancel the edit first.
- **An order for a customer who called** is placed on the site, with their details. Medusa's draft orders are
  not in the menu: they know nothing of the delivery fees, custom sizes, the stock and the languages.

Designs Adel picked from samples on 22 Dec 2026 (tasks T063, T071,
https://claude.ai/artifact/85zeYSqt42d8y4e9mbKsUb#q3): option A, all in the one panel.

- **Mark delivered**, at the panel's top beside the language: records one delivery of every piece
  and marks it delivered in one step, in place of Medusa's three, and the customer gets the
  "Order delivered" email. It asks to confirm first; with money still to pay, the question names
  the amount, and **Collected and delivered** records it as cash on delivery, today, by you. Gone once the order is delivered or
  cancelled, and while a cancellation request waits (answer the request first).
- **A cancellation request**, as a tinted strip at the top of the panel: the day it was asked and
  the customer's reason, with **Decline** and **Accept and cancel**, each asking to confirm.
  Accept cancels the order: its stock comes back, and the customer gets the "Order cancelled" email
  ("as you asked"). With money paid on the order, it asks what Casamia keeps first (see "Cancelling
  a paid order", under Payments). Decline keeps the order going and emails the customer, who may ask
  again. The team is emailed about each request.
- **Cancel order**, beside "Mark delivered", for a customer who asked by phone or on WhatsApp, at any
  time before delivery. Medusa's own **Cancel order** still works while nothing was paid; with money
  paid it answers "Use the Casamia order panel". Either way, a waiting request is then counted as
  accepted.

### Codes and offers (D19, D26)

A page of its own in the menu, "Codes and offers", with two lists, one above the other (option A,
Adel, 23 Dec 2026, https://claude.ai/artifact/BeY8JNRnc73W8rxL6HYN2V#q3). Each row's menu has
**Edit**, **End now** and **Delete**, each asking to confirm. Prices are in EGP including VAT,
whole pounds.

- **Coupon codes**: the code, what it takes off, when it ends, its minimum order, its uses so far
  (and its limit; every placed order that used it counts, a cancelled one too) and its status:
  Active, Used up or Ended. **Create code** asks for the code
  (letters and digits, 3 to 20, made upper case, not already a code or an offer's code), a
  percentage (1 to 100) or an amount in pounds off the pieces (never the delivery), and optional
  end day (the end of that day, Egypt time), minimum order (the pieces before the discount) and
  limit (placed orders count). A shopper uses one code at a time.
- **A used code** keeps its code and what it takes off; only its end day, minimum and limit can
  change, and the limit can't go below the uses so far. Ending or deleting it stops it at once;
  orders already placed keep it.
- **Free-delivery offers**: the name (for the team only), its code if it has one, its conditions,
  its dates, its uses and its status: Scheduled, Active or Ended. Delivery is free when every
  condition holds: its dates, its governorates (none ticked: all), its minimum order (the pieces
  after any code's discount), and every piece in the bag from its categories (sub-categories
  included) or collections. Without a code it applies by itself; with one, only once the shopper
  applies that code. When several fit, the fee is waived once. A category deleted later drops
  out of the offer; once all its categories and collections are deleted, the list says so, the
  offer fits no order, and an edit keeps them until new ones are ticked. **End now** on an offer
  that has not started ends it today.
- Each code and offer is a Medusa promotion with its own campaign; change them here, not in
  Medusa's Promotions page. One turned off there is listed as Ended, and shoppers can't use it.
  Codes Medusa makes for offers without one start with `OFFER-`.
- A shopper can try 10 codes in 10 minutes on one bag (50 from one internet address), against
  guessing codes.

An order's **Casamia order** panel shows its **Coupon code** with what it took off, and its
**Delivery fee** with the offer that waived it, even once the code or offer is deleted. The team's
"New order" email has the same two lines.

### Newsletter (D23)

A page of its own in the menu, "Newsletter" (option A, Adel, 24 Dec 2026,
https://claude.ai/artifact/EYnqKXwd3VVxpxDrA98ZaQ#q3): every address signed up from the shop's
footer, newest first, 20 to a page, with its language, the day it signed up and its status,
Subscribed or Unsubscribed (with the day). Under the title, how many are subscribed.

- **Download CSV** gives the subscribed addresses only, one per row: `email,language,date` (the
  day it signed up, Egypt time), for a newsletter tool such as Resend or Mailchimp. The shop sends
  no newsletters itself.
- Signing up sends one "Welcome to Casamia" email in the page's language. Signing up again with a
  subscribed address changes nothing and sends nothing; an unsubscribed one is subscribed again
  and welcomed again. One internet address can sign up 10 times an hour.
- The welcome's **Unsubscribe** link opens a page of the shop that takes the address off the list
  as it opens and says so; there is nothing to press. The address stays in the list as
  Unsubscribed, and out of the CSV.

## Payments (feature 004)

The owner's guide to the shop's money (`specs/004-paymob-payments/`): paying online, the payments
the team records, payment requests, refunds and cancelling a paid order, and the two payment
settings.

### Paying online

Shoppers choose **Pay online** or cash on delivery at checkout. Paying online takes them to
Paymob's own secure page; Casamia never sees a card. The order is placed only once Paymob confirms
the payment (its signed message, or its answer when the shop asks it), and it arrives paid in
full: Medusa shows its payment as **Captured**, and the **Casamia order** panel lists it as "Paid
online" with its amount, its way (the card's last four digits) and Paymob's reference, the
transaction number to look up in Paymob's dashboard. A declined or abandoned payment leaves no order.

While a shopper pays, their bag, its pieces and its code are held for them for up to 30 minutes,
so nothing runs out meanwhile.

If Paymob confirms a payment for a bag that was already ordered (paid twice, or ordered with cash
on delivery meanwhile), the payment is added to that order, beside the first, and the team gets a
"Money to refund" email with the amount to give back (the panel shows it as **Owed back**). Send it
back with **Refund** (see "Refunding" below).

Paying online is switched on by the server's Paymob settings: Paymob's keys and the ways to pay
offered, typed on the server by Adel (`deploy/README.md`, "Paying online"). Without the secret key,
checkout offers cash on delivery only.

### Recording a payment

Every payment you take by hand is recorded on the order's **Casamia order** panel: **Record
payment** opens a form at the side.

- **How it was paid**: cash at the showroom, card machine at the showroom, cash on delivery or bank
  transfer.
- **Amount**: whole pounds, up to what is still to pay (filled in for you).
- **Date paid**: today or earlier.
- **Note**: if you like, such as the receipt number. Only the team sees it.

The customer gets the "Payment received" email with what is paid and what is left, and their order's
page shows it. The cash collected at the door needs no form: **Mark delivered** records it, and the
"Order delivered" email says the order is paid in full. If the courier brought back less than what
was left, record what came in with **Record payment**, and mark the order delivered once the rest is
collected.

Medusa's own **Capture payment** and **Mark as paid** are closed and answer "Use the Casamia order
panel", so every payment has its way and day.

### Asking for a payment

On a cash-on-delivery order, **Request payment** on the **Casamia order** panel asks the customer to
pay part of it (or all) before you start. The form fills in the share from the settings; change it to
any whole amount up to what is still to pay.

The customer is emailed a link to pay on Paymob's page, and their order's page shows it with "Pay
now". While it waits, a strip above the payments says how much, who asked and until when the link
works, with:

- **Send on WhatsApp**: see below;
- **Copy link**: to send it yourself;
- **Record as paid**: the customer paid at the showroom instead; the link then stops working;
- **Change amount**: sends a new request and email; the earlier link stops working.

Once paid online, the payment joins the list by itself, the customer gets "Payment received" and the
team "Requested payment paid". A link that ran out, or an order cancelled meanwhile, ends the
request; ask again whenever you like. Recording another payment that leaves less to pay than was
asked for ends it too.

A customer who had Paymob's page open when the link ended can still finish paying. The payment is
recorded all the same, and shows as **Owed back** if it is more than the order costs.

### Sending the link on WhatsApp

**Send on WhatsApp** opens your own WhatsApp, on the customer's number, with the message written in
the language they ordered in: the amount, what is left for delivery, the link and until when it
works. Read it, change it if you like, and press send. Nothing is sent by itself, and the shop can't
tell whether you sent it.

### Removing a mistake

**Remove**, beside a payment the team recorded, asks first. The payment stays on the order struck
through, with who removed it and when, and no longer counts as paid. The customer's page shows it
struck through with "Removed"; they are not emailed. It can't be put back: record it again. A
payment made online can't be removed, and neither can one whose money already went back: see
"Refunding".

### Refunding

**Refund**, beside the other payment buttons, shows whenever money can go back:

- **Money owed back** (paid twice, or paid after the order was cancelled): the amount is filled in. It
  goes back through Paymob to the same card or wallet, or by bank transfer.
- **Money you give back** as a kindness, on an order that goes on or was delivered: type the amount.
  It goes back through Paymob only, and the order then costs that much less, so nothing more is asked
  of the customer. Money paid by hand can't be given back this way.

Through Paymob, the money leaves at once and can't be called back. By bank transfer, the panel shows
**To send**: make the transfer from your bank, then press **Record as sent**. Either way the customer
gets the "Refund" email once the money is on its way, and their order's page shows it. A payment made
with seven goes back whole or not at all.

Each refund says where it stands:

- **On its way**: Paymob has not answered yet. There is nothing to do; it settles by itself.
- **Sent**: done.
- **Failed**: Paymob did not make it, with its reason. Press **Try again**, or, for money owed back,
  use **Refund** to send it by bank transfer. The customer only sees that it is on its way. If it
  fails after you have left the page, the team is emailed "Money to refund".

When someone else refunded, or the customer paid, while your form was open, it says that the money has
moved: close it, look at the refunds on the panel, and open it again if there is still something to
send.

Always refund from this panel; Medusa's own refund button is closed. A refund made in Paymob's own
dashboard is added to the order by itself, and the team is emailed **"Check a refund"**. The same email
comes when Paymob makes a refund the panel showed as failed. Check then that the customer did not also
get the money another way, for example by a bank transfer you made meanwhile. After money is given back, Medusa's own summary may show an
"outstanding amount": the panel's figures are the right ones.

### Cancelling a paid order

**Cancel order** (or **Accept and cancel**, when the customer asked) opens a form when money was paid:

- **Casamia keeps**: 0 filled in. Once production has started you may keep up to 30% of the order,
  never more than was paid.
- **Goes back to the customer**: what is left and how, worked out as you type: money paid online first,
  back to its card or wallet, then the rest by bank transfer.

The order is cancelled, its stock comes back, and the customer is emailed what they paid, what is
kept and what comes back. A bank transfer then waits for you as **To send**. If Paymob does not make
its refund, the order stays cancelled and the refund shows as **Failed**, to try again.

## The team (feature 005)

Each person signs in with their own email and password, and sees only what their role needs
(`specs/005-back-office/contracts/access.md`). The **Team** page in the menu is the owner's.

- **Owner**: everything. There is always at least one: the last one can't be switched off or given
  another role.
- **Sales**: orders and their delivery days, the payments they ask for and record, customers, the stock
  numbers and reviews.
  Products and prices can only be read. Where a refund, a removed payment or cancelling a paid order
  would be, the order's panel says "the owner does this".
- **Workshop**: the pieces to make, without the customer's name or any price (see "Stages and the
  workshop's list" below). Their list is the first page they see.

**Add a person** asks for their email and role, and emails them an invitation. Its link works once,
for 7 days; they choose their own password and sign in with that email. The list shows who has not
accepted yet: **Send the invitation again** in the row's ⋯ menu sends a new link and ends the old one.

**Change role** and **Switch off** count from the person's next click, even if they are signed in. What
they did stays on the orders. **Switch on** brings the account back as it was.

- **Forgotten password**: "Reset" on the sign-in page. The link works once, for 15 minutes, and a new
  password signs the person out everywhere else. The page says the same for an address without an
  account. Up to 5 an hour for one address.
- **Five wrong passwords in a row** pause signing in with that address for 15 minutes. A new password
  opens it at once.
- The first person to sign in after this feature arrives becomes Owner; every later account is added
  on the Team page. Medusa's own Users page, its invitations and its "Fulfill" button on an order are
  closed: people are added here, and an order is delivered with **Mark delivered**.

## Stages and the workshop's list (feature 005)

Every order has one stage, for all of its pieces: **Placed**, **In production**, **Quality check**,
**Ready**, then **Delivered** or **Cancelled**. An order whose pieces all come from stock goes from
Placed straight to Ready.

- **Moving it on**: the order's panel, and the workshop's page, have one button for the next stage
  ("Start production", "To quality check", "Mark ready"). It says what the customer will see and asks
  first. **Move back** beside it corrects a mistake; nobody is emailed.
- **What the customer sees**: Placed, In production, Ready and Delivered on their order's page, each with
  its day. Quality check still shows as In production. They are emailed when production starts and
  when it is ready, once each, whatever is moved back and forward.
- **The timeline** under the stage keeps every move with the day, the hour, who made it and whether the
  customer's email about it was sent. An email that waited because the mail server was down is sent
  later only if the order is still at that stage.
- **The due day** is the day the order was placed plus the longest lead time of its pieces made to
  order. After it, the order shows as **Late** until it is ready. Only the team sees it. A piece with no
  lead time in its Casamia details is not counted, so fill it in: with none known there is no due day.
- **Pieces changed with Medusa's "Edit order"** count too: a piece to make that is added goes to the
  workshop's list, and its lead time counts from the day it was added.
- **Starting production waits** while the customer asks to cancel: answer the request first. When a
  payment you asked for is not paid yet, the panel names the amount and asks if you start anyway; the
  workshop is sent to Sales or the owner instead.
- **What can be kept** when a paid order is cancelled depends on it: nothing before production started,
  up to 30% after, also if the order was moved back since.

**Orders by stage**, above the list of orders, counts the orders at each stage and the late ones; press
one to list them. Medusa's own list below stays as it was.

**Workshop**, in the menu, lists the orders to make with the earliest due day first: photo, size, custom
measurements, fabric and how many. A piece from stock says "From stock, nothing to make". An order leaves
the list when it is ready, delivered or cancelled. There is no name, address or price on it, so it can
stay open on a tablet in the workshop. An order placed before this feature isn't on it, nor under "Late", until Sales
or the owner starts its production or sets its delivery day.

If two people have the same order open and one moves it, the other is told "This order has moved since
you opened it" and sees where it is now.

## Deliveries (feature 005)

**The delivery day** is a part of the "Casamia order" panel, under the stage, until the order is
delivered or cancelled.

- **Set the day** opens a form: the day (today or later), the hours if you agreed any, who delivers
  (Casamia's team, a freight partner or a courier) and a note for the driver. With a courier, its name
  and the link to follow the parcel can be added: the customer sees both.
- **The customer** gets one email each time the day or the hours are new, and sees them on their order's
  page. The note is never shown to them, and a change of the note alone sends nothing.
- **Remove the day** takes it off. Nobody is emailed, so call the customer if they expect you.
- A day can be agreed before the order is ready. When it becomes ready, that email has the day in it.

**Deliveries**, in the menu, for the owner and Sales, shows:

- **Ready, no day yet**: call these customers.
- **Day passed**: not marked delivered on their day. Set another day, or mark them delivered.
- **The coming days** in order, each delivery with its hours, name, mobile, address, pieces, note and the
  cash to collect. One that isn't ready yet says its stage.

**Print** beside a day gives the driver that day on paper, with everything they need. An order leaves the
page once it is delivered or cancelled.

## Returns (feature 005)

**What can come back.** A piece from stock, unused, within 14 days of the delivery; any piece with something
wrong with it, or that isn't what was ordered, within 30 days. A piece made to order only comes back when
something is wrong with it. The shop says so on each piece's page and at checkout.

**The customer asks** on their order's page: which pieces, why, and whether you collect them or they bring
them to the showroom. They see what they get back before they send it. You get an email, and the order
opens on **Returns** in the menu, for the owner and Sales:

- **Waiting for your answer**: open the order, then **Accept**, or **Decline** with a reason. The reason is
  emailed as you write it, so write it in the customer's language. After a no they can ask again while
  their days last.
- **Pieces are back**: the owner refunds each one by the day it says, 7 days after the pieces came back.
- **Refund not sent yet**: a bank transfer to make and record as sent, or a refund Paymob did not make.
- **On their way back**: once the pieces are with you, press **The pieces are back** on the order. If they
  never come, press **Decline** and say so.

**The pieces are back** asks how each one came back. "Sell again" puts it back in stock at once. It is off
for a damaged piece, and a piece made for a customer is never put back.

**Refund the return** is the owner's. What the customer was told is filled in; you can change it, from
nothing up to what the order costs. The form says what goes back through Paymob and what by bank transfer,
which you then record as sent. What was still to pay on the order comes off first. When every piece comes
back with something wrong with it, the delivery they paid comes back too, once, with the last one; the form
says when it is added or left out. It can't be undone.

**Start a return** on the order's panel is for a customer who called. It is accepted at once and can be
started after the 14 or 30 days too, when you decide so.

**The trip** costs the customer the delivery fee of their governorate on the day they ask. It is free when
something is wrong with a piece, and when they bring the pieces themselves.

## The homepage (feature 005)

The words, photos and links around the products are on a page of their own in the menu, **Homepage
content**, the owner's only. It lists twelve parts, in the order a visitor meets them:

- **Top of every page**: Top bar, Links in the menu.
- **Homepage**: Opening photos, Sale, Made to measure, Designer, Showroom.
- **Footer of every page**: More links, Help links, WhatsApp and Instagram, Newsletter line, Payment
  logos.

**Edit** opens one part; **Save** puts it on the site within 5 minutes. The rooms and their photos are
set on the categories, "Picked for you" on its collection, the large photo with pins under Looks, and
the reviews on the Reviews page.

- **Both languages**: every text has an English and an Arabic field. When one is empty, nothing is saved
  and the message under the field says which. The sale line, the showroom's address and its opening
  hours may be empty in both: the site then leaves them out. So may the WhatsApp number and the
  Instagram account.
- **A photo full of small details** (a patterned rug, leaves, many cushions) shows later than a calm one on a
  slow phone: its file is several times bigger at the same size. Keep the first opening photo calm.
- **Slides, links, lines**: add, remove, or move them with the arrows. The opening photos and the sale
  keep at least one photo.
- **Photos**: JPEG, PNG or WebP, 10 MB at most; the form says the smallest size. Put the
  dot on what must stay in view: drag it, click the photo, or use the arrow keys (Shift for finer
  steps). The two small pictures show how the photo is cut on a computer and on a phone. The description is read aloud to people who can't see it.
- **Links**: open the page on the site, copy its address and paste it. A new or changed link is opened
  on the site first and refused when it doesn't open; a page made just now opens after 5 minutes. An
  address elsewhere starts with https://, and isn't checked.
- **A sale**: in Sale, switch on "Show a sale on the homepage", then its texts, photos and last day. It
  leaves the site by itself at the end of that day, Egypt time, with the line above the menu. That line
  is written in Top bar, and shows without a sale too: after taking a sale off, empty it there. The
  prices are set on the sale's price list (see "Sales" above).
- **Two people at once**: when someone else saved the part while it was open, the window says who. "Open
  the new version" drops what you typed; "Save mine over it" keeps yours.

## Pages and the seller's details (feature 006)

**Pages** in the menu, the owner's only, lists the nine pages in the site's footer (Delivery, Returns,
Warranty, Payment, Cancellation policy, Made-to-measure orders, Care, Terms, Privacy) and **Seller's
details**. **Edit** opens one; **Save** puts it on the site within 5 minutes, with that day as "Last
changed".

- **A page** has a title and parts, each with a heading and a text, in both languages. Add, remove or move
  parts with the buttons; one always stays.
- **In a text**, an empty line starts a new paragraph, and lines that start with "- " make a list. Write a
  link as `[Returns](/help/returns)`: the words in square brackets, then the address in round ones, with no
  space between. An address copied from the site works too. A link that doesn't open is refused.
- **The words the site started with are drafts.** Have the lawyer read them before the shop opens: the
  points to check are in `specs/006-launch-prep/checklists/lawyer.md`.
- **Keep the pages and the shop's rules the same.** The number of days for a return and the share kept of a
  cancelled order are set in the code: a new number on a page doesn't change what the back office does.
  The email "Order placed" also says 7 working days to change an order and a warranty of 2 years: tell the
  developer if you change either on a page.
- **What a customer agreed to** is kept with the order. On the order's page, the "Casamia order" panel says
  **Agreed to**: "Terms of 3 Jan 2027", "Returns policy of 3 Jan 2027" and the other pages that are part of
  the terms. Press one to read the words of that day, in the customer's language, also after you changed
  the page. Sales see it too. Change these pages at a quiet hour: the site shows the new words within 5
  minutes, and an order placed in between is noted under them.
- **The delivery fees** under Delivery come from **Delivery fees**; nothing is typed twice.
- **Seller's details** show at the end of Terms and Privacy; the phone and email also show under "Questions?"
  on every page. The law asks a shop to show all of them. An empty one is left out.

## Someone asks about their data (feature 006)

The Privacy page promises an answer within **6 working days**. Two commands on the server do the work; whoever
looks after the server types them (`ssh` to it, then `cd ~/casamia/deploy`).

1. **Make sure it is them.** They write from the mobile on their order, or from its email. If not, write to that
   email first. Ask which other emails they used: each one is looked up by itself.
2. **They want to know what you keep**: `bash person.sh copy`, and type their email. It saves one file,
   `person-<day>-<time>.json`, with their account, orders, payments, returns, consultations, reviews, wishlist, open
   bag, newsletter and the emails sent to them. **Read it first**: the team's own notes about them are in it. A
   consultation marked `"foundByMobileOnly": true` was booked with their mobile and no email, so it may be a relative's:
   take it out if it is. Then send the file to that email, and delete it from the server.
3. **They want to be forgotten**: `bash person.sh erase`, and type their email. It first shows what goes for good and
   what stays without their name. If there are consultations with their mobile and no email, it asks whether those are
   theirs too: **no** leaves them. Type the email again to do it. It can't be undone.

- **What stays** is what the accounts need: their orders, payments, refunds and returns, with the pieces, the amounts
  and the governorate. The order shows **Erased customer** and no email, mobile or address. The reports keep the same
  figures. A review keeps its words, under "A customer".
- **Their order's page closes**, so they can't ask for a return there any more. Tell them before, if the days for a
  return aren't over.
- **Not yet**: it refuses, and names the orders, while one is on its way, a return isn't settled, or money is still to
  go back or to be paid. Finish those first. It also refuses while a confirmed consultation is still to come: cancel it
  on the Consultations page. And while they are paying online, or were until a moment ago: try again in an hour.
- **Someone who works for the shop, or once did**, is never erased this way, as their name stays on what they did.
  Switch them off on the Team page. Their copy can be made.
- **Orders made in someone else's account** with this email stay that person's. Only the email on them changes, to the
  account's own. The command names them.
- **The nightly backups** still hold them until the last one from before is deleted, 30 days later. If you ever go back
  to a backup, erase them again: keep a list of the days you erased someone, without their name.
- **Paymob and the email service** keep records of their own, which these commands don't reach.
- **By hand**: the emails about them in the team's own inbox, their chat on WhatsApp, and any newsletter list you
  downloaded.
- **Notes about other people** are searched too. Their email is taken out of one and reads **[erased]**; the rest of the
  note stays. If the email is anywhere else the command can't change, nothing is erased and it says where.

## Consultations (feature 005)

The **Consultations** page in the menu, for the owner and Sales. A request sent from "Book a free
consultation" on the site waits here, and is emailed to the address in Casamia settings with a button
that opens it. The visitor is told that someone calls within a day, so one waiting longer is marked
**Waiting over a day**.

- **List**: those waiting for a call, the longest wait first; then the confirmed, the soonest first. One
  whose day has passed asks **Was it held?**: mark it as done, or cancel it. "Show done and cancelled"
  adds those of the last 30 days.
- **Week** and **Month**: every time with its consultations and how many places are left. A week starts
  on Saturday. Press a day of the month to open its week. Cancelled ones are not shown.

**Press a consultation to open it.** Call the visitor, then:

- change the day, time or place if you agreed another, type their address or the video call's link, and
  press **Confirm**. It takes a place at that time. A visitor who left an email gets the confirmation
  in their language; **Send the confirmation on WhatsApp** opens the same as a ready message.
- **Save** keeps a change without confirming. On a confirmed one, another day, time, place or address is
  emailed to them as a change.
- **Cancel consultation** frees its place, and emails them.
- **Mark as done** appears from its day on. Nothing is sent.
- **Note for the team** is never shown to the visitor. It can be written after the day has passed too.

**When someone else changed it while you had it open**, nothing of theirs is undone. The panel shows the
consultation as it is now, with what you typed still in its place, and says so: look at it, then press
the button again.

The page looks for new and changed consultations by itself, each minute while you have it in front of
you.

In the emails to the visitor, "WhatsApp" opens a chat with the number set in Homepage
content, "WhatsApp and Instagram".
Times are said to be Egypt's there, in the WhatsApp message and on the site.

**Add by hand** is for someone who called or wrote: any day from today, confirmed at once or waiting. A
mobile from another country starts with + and its code. An email with a mistake in it, such as
`mona@gmail`, is refused, as the visitor would hear nothing.

**How many at the same time**: the owner sets it in Settings → Store → Casamia settings, "Consultations at
the same time". A time is crossed out on the site once that many are **confirmed** for it, whatever their
places; those only waiting never close one. The team can't confirm more than that either. A lower
number cancels nothing already confirmed.

The site offers the 14 days from tomorrow, at 11 am, 1, 3, 5 and 7 pm, Egypt time. These are in the
code, as are the texts of the emails and of the WhatsApp message.

## Reports (feature 005)

How the shop is doing, on a page of its own in the menu, **Reports**, the owner's only. It opens on
**This month**, the 1st to today; **Last month** is one press away, and **From**, **To** and **Show** give
any other days. All days are Egypt's.

- **Orders placed**: how many, and what they cost with delivery, after codes. An order counts on the day it
  was placed, also when it was cancelled later. **Orders cancelled** are counted on the day they were
  cancelled, so some may have been placed in an earlier month.
- **Money collected**, by each way of paying: on the day the money came in, whenever the order was
  placed. A payment written on an order counts on the day given there, not the day it was written; one
  removed as a mistake doesn't count.
- **Refunded**: on the day the money went back; for a bank transfer, the day somebody pressed “Record as
  sent”, so press it on the day you send it. A refund that waits, or that Paymob didn't make, counts
  once it is sent. **Net collected** is the money collected less the refunds; it can be below zero.
- **Best sellers**: the ten pieces sold most on the orders placed in these days, all sizes and fabrics
  together, with what was paid for them after codes, without delivery. Cancelled orders are left out,
  and so are pieces that came back, once you have refunded their return.
- **Still to pay**: every cash-on-delivery order not paid in full, the oldest first, each with a link to
  its page. This is how things stand **now**, whatever the days chosen above.
- **Not counted** shows only when it has to: an order whose amounts the shop can't work with, such as more
  than 99 of one piece, half a pound, or a code worth more than its pieces. “Edit order” no longer takes
  these, so it can only be an old one. It is in none of the figures and is named here and in the file,
  with a link, until its amounts are put right.
- **Download CSV** gives the same figures as one table for Excel, Google Sheets or the accountant. Its
  name holds the days, and its amounts are plain numbers that can be added up.

Nothing is stored: the figures are worked out each time from the orders themselves, so a mistake put
right on an order is right here too, also for a month that is over. Only money that belongs to an order
counts: an online payment that went straight back because its order couldn't be placed is seen at Paymob
only.

## Photos of the pieces

The shop shows a product's **first** photo on one solid warm background (`docs/homepage-design.md`
"Shop pages"). It works when that photo shows the whole piece alone on a white background, in
landscape 3:2; photos in a room can follow as the second and later ones. On the shop's pages the
1st, 6th, 11th… piece of the Shop order is shown wide, so a sofa, bed or table suits those places.
The first piece of each category in the Shop order also stands for that category in the header's menu.
