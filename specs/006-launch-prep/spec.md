# Feature Specification: Launch prep

**Feature Branch**: `006-launch-prep` (its phases, each on its own branch and pull request, are set
in the plan, as for features 001 to 005)

**Created**: 2027-01-01

**Status**: Draft

**Input**: User description: "go ahead with 006" (Adel, 1 Jan 2027): launch prep, as placed in
`docs/phases.md` ("After feature 001": the policy pages, the cookie notice with Google Analytics and
Meta Pixel), `docs/tech-spec.md` (Build phases 6: real photos, Arabic copy, search engines,
analytics, speed and accessibility checks, live Paymob keys, domain) and `docs/decisions.md`.

This feature makes the shop ready to open. Every page the footer promises exists: delivery, payment,
cancellations, returns, warranty, made-to-measure orders, care, privacy and terms. A customer agrees
to the terms when placing an order, and gets them in the order's email with the seller's details, as
Egypt's Consumer Protection Law asks. The owner learns how many visitors look, add to the bag and
buy, only from those who allow it. The shop is found in search engines and looks right when its links
are shared. And the owner has one command that says what is still missing before opening, one that
clears the trial orders and example pieces away, and a written way to move to the real domain.

Features 001 to 005 built the shop, its payments and the back office. Seven of their links still lead
to "coming soon". What only Adel can bring (the lawyer's agreement, the photoshoot, the domain, the
outside accounts) is not built here; this feature makes each of them a small step once it arrives.

## Clarifications

### Session 2027-01-01

Adel was away and asked for the recommended option in each (1 Jan 2027). Each can be changed.

- Q: Who changes the words of the policy and help pages? → A: The owner, in the back office, in both
  languages, as for the homepage's content: the lawyer's wording comes before the opening and changes
  after it, and a shop must be able to correct a policy the same day (FR-003, FR-004).
- Q: How long is the warranty? → A: 2 years against making faults for furniture and mattresses, the
  least the law allows for lasting goods; for everything else the law's 30 days for a faulty piece.
  A longer one is Adel's to offer (FR-001).
- Q: What can a visitor choose about cookies? → A: "Accept" and "Decline", equally easy to see, and
  "Choose", with one switch for measuring and one for advertising: the data law asks for a separate
  yes for each purpose (FR-013, FR-014).
- Q: How does a person get or erase what the shop keeps about them? → A: They write to the shop; the
  owner runs one command that gives a copy of everything, or erases what need not be kept. No page in
  the account for now: few people ask, and the answer is due in 6 working days (FR-034, FR-035).
- Q: How are the trial orders and example pieces removed before opening? → A: With one command that
  shows what it will remove, asks for a typed yes, and refuses once the shop is open. The real pieces
  the owner has entered stay (FR-029, FR-030).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The shop's policies and help pages (Priority: P1)

Nour likes the Nile sofa but wants to know what happens if it arrives damaged. She opens "Returns" at
the foot of the page and reads, in Arabic, in short parts with clear headings: 14 days for unused
pieces sold from stock, 30 days when something is wrong, who pays for the trip, and when the money
comes back. On "Delivery" she finds the fee for Alexandria, the same one checkout will charge. At the
end of each page she can write to the shop. Later the lawyer changes two sentences of the returns
policy; the owner opens "Pages" in the back office, changes them in both languages and saves, and the
site shows the new text and its date.

**Why this priority**: The footer promises these pages and they do not exist. The law requires the
seller's details, the terms and the right to return before an order is placed, and the shop cannot
open without them.

**Independent Test**: Open each page from the footer in both languages on a phone and a computer;
change one in the back office and see it on the site.

**Acceptance Scenarios**:

1. **Given** any page of the site, **When** a visitor follows a Help link, Privacy or Terms in the
   footer, **Then** the page opens in the visitor's language with its title, the day it last changed
   and its parts, and no footer link leads to "coming soon".
2. **Given** the Delivery page, **When** it opens, **Then** it lists every governorate with the fee
   set in the back office, and those with no fee yet say to ask on WhatsApp.
3. **Given** the Terms page, **When** it opens, **Then** it shows the seller's details: legal name,
   address, phone, email, commercial register number and tax card number, each as the owner typed it.
4. **Given** the owner in the back office, **When** they change a page's text in both languages and
   save, **Then** the site shows it within 5 minutes with today's date, and who changed it is kept.
5. **Given** a page with a part whose Arabic is missing, **When** the owner saves, **Then** nothing is
   saved and the form says which part needs its Arabic.
6. **Given** the backend is away, **When** a visitor opens a help page, **Then** it shows its last
   saved words.
7. **Given** a team member with the Sales or Workshop role, **When** they try to open or change
   "Pages", **Then** they cannot.

---

### User Story 2 - An order states its terms (Priority: P1)

Karim is about to place his order. Above the button one line says that by placing it he agrees to the
terms and the returns policy, both a tap away without losing what he typed. He places it. The email
that confirms it now ends with who sold it to him, how long he can change or return it, the warranty,
and links to the full policies. A year later he can still find them in his mailbox.

**Why this priority**: The law asks for these before the contract and again in writing at once after
it. Without them a customer can withdraw on better terms than the shop meant.

**Independent Test**: Place an order in each language, paid online and with cash on delivery; check
the line at checkout and the email.

**Acceptance Scenarios**:

1. **Given** checkout, **When** the visitor reaches the button, **Then** a line above it says that
   placing the order means agreeing to the terms and the returns policy, each a link that opens
   without losing what was typed.
2. **Given** a placed order, **When** its confirmation email arrives, **Then** it holds the seller's
   details, the days to change and to return, what cannot be returned, the warranty, and links to the
   policies in the order's language.
3. **Given** the seller's details were changed after the order, **When** the customer opens the old
   email, **Then** it still says what was true on the day of the order.
4. **Given** an order placed today, **When** the owner looks at it later, **Then** the back office
   shows which version of the terms (its day and its words) the customer agreed to.

---

### User Story 3 - The shop opens for real (Priority: P1)

Adel has bought the domain and entered the real pieces. He runs the launch check: a list shows what
is ready and what is not. Two governorates have no fee, the showroom's address is still the example,
three pieces have no Arabic description, Paymob still uses the test keys, and eleven example pieces
are still in the shop. He fixes them one by one. Then he clears the trial away: the command says it
will remove 34 trial orders and 29 example pieces, keeps his 96 real ones, and waits for his yes. He
follows the written steps to the new address, runs the check again, and everything is ready.

**Why this priority**: Opening with a test key, an example address or a sample review on show costs
money or trust, and nobody can keep forty such things in their head.

**Independent Test**: On a shop filled with example data, run the check, fix each point and run it
again; clear the trial data and check what is left; follow the written steps on a fresh server.

**Acceptance Scenarios**:

1. **Given** a shop with something missing, **When** the launch check runs, **Then** it lists each
   missing thing in plain words with where to fix it, and ends by saying the shop is not ready.
2. **Given** nothing is missing, **When** it runs, **Then** it says the shop is ready and lists what
   only a person can confirm (the lawyer's agreement, the alerts, a real payment and refund).
3. **Given** trial orders, customers, bookings, sign-ups, reviews and example pieces, **When** the
   clearing runs, **Then** it first shows how many of each it will remove and what it keeps, and
   removes nothing until the word it asks for is typed.
4. **Given** it has run, **When** the owner opens the back office, **Then** the real pieces, the
   categories, the words and photos of the site, the fees, the settings and the team's accounts are
   as before, and no trial order, customer or example piece is left.
5. **Given** the shop is open to search engines or takes real payments, **When** the clearing is run,
   **Then** it refuses.
6. **Given** the clearing fails half-way, **When** the owner looks, **Then** either everything or
   nothing was removed, and running it again is safe.
7. **Given** the written steps, **When** someone follows them on the staging server with a bought
   domain, **Then** the shop answers at the new address, the old address leads to it, and every email
   and link uses the new one.

---

### User Story 4 - Measuring, only with permission (Priority: P2)

Nour's first visit shows a quiet notice at the foot of the screen: the shop would like to measure
visits and show its adverts to people who have been here. "Accept" and "Decline" look the same, and
"Choose" lets her allow one and not the other. She declines and nothing is sent to anyone. Karim
accepts. At the end of the month Adel sees in Google Analytics how many people looked at the Nile
sofa, put it in the bag and bought it, and which Meta advert brought them.

**Why this priority**: The owner needs to know what sells and which adverts work, but the shop can
open without it, and the data law requires a clear yes first.

**Independent Test**: Visit with each choice and watch what leaves the browser; place an order after
accepting and check that it is counted once with the right amount.

**Acceptance Scenarios**:

1. **Given** a first visit, **When** the page opens, **Then** the notice shows, the page can be used
   with it open, and nothing has been sent to or stored for Google or Meta.
2. **Given** the notice, **When** the visitor declines, **Then** it closes, nothing is ever sent, and
   it does not come back for 6 months.
3. **Given** the visitor accepts only measuring, **When** they go on, **Then** visits are measured and
   nothing goes to Meta.
4. **Given** a choice was made, **When** the visitor opens "Cookie choices" in the footer, **Then**
   they can change it as easily as they gave it, and a withdrawn yes stops at once.
5. **Given** an accepting customer, **When** their order is placed (for an online payment: when the
   shop confirms it to them), **Then** the purchase is counted once, with its number, pieces and total
   in EGP, and not again however often the order's page is opened.
6. **Given** an order's private page, a payment link, a sign-in link or the account, **When** it opens,
   **Then** nothing is sent from it, and no later page tells anyone its address.
7. **Given** no measuring account is set up, **When** anyone visits, **Then** no notice shows.

---

### User Story 5 - Found and shared (Priority: P2)

Someone searches for a linen sofa in Arabic. The result shows the piece's Arabic name, its price and
that it can be ordered. They send the link to their sister on WhatsApp; the message shows the sofa's
photo, name and a short line, not a bare address.

**Why this priority**: Most first visits come from a search or a shared link, and in Egypt links are
shared on WhatsApp. The shop works without it, but nobody finds it.

**Independent Test**: Read every kind of page as a search engine and as a link preview does, in both
languages; check the results with Google's own test.

**Acceptance Scenarios**:

1. **Given** any public page, **When** its link is shared, **Then** the preview has a photo, the
   page's own title and a line in the page's language.
2. **Given** a piece, **When** a search engine reads its page, **Then** it finds its name, photos,
   price, whether it can be ordered, delivery cost and return rules, and they match the page.
3. **Given** the help and policy pages, **When** the list of pages for search engines is read,
   **Then** it includes them in both languages, and no private page.
4. **Given** the shop is not open yet, **When** a search engine visits, **Then** it is still kept out.
5. **Given** a category with its own photo and words, **When** it is shared, **Then** the preview
   shows that photo.

---

### User Story 6 - Fast and usable for everyone (Priority: P2)

Every kind of page, not only the homepage, opens quickly on an ordinary phone and can be used with a
keyboard, a screen reader and large text, in both languages.

**Why this priority**: Earlier features checked their own pages as they were built. Before opening,
the whole shop is checked together, with the notice and the measuring on.

**Independent Test**: Run the speed and accessibility checks on every kind of page in both languages,
at phone and computer widths, and go through an order with the keyboard alone.

**Acceptance Scenarios**:

1. **Given** each kind of page on a slowed-down phone, **When** it opens, **Then** its main photo or
   title shows in under 2.5 seconds, also with the notice open and after accepting.
2. **Given** each kind of page, **When** it is checked for accessibility, **Then** no serious problem
   is found in either language.
3. **Given** a visitor with a keyboard only, **When** they go from the homepage to a placed order,
   **Then** every step can be reached, seen and used, the notice included.
4. **Given** text made twice as large, **When** a page opens, **Then** nothing is cut off or covered.

---

### User Story 7 - Words and photos ready to replace (Priority: P3)

Adel sits down with a cup of coffee and reads every Arabic sentence of the shop beside its English,
in the order a visitor meets them, and marks what to change. He sends the photographer a list: which
pictures are needed, how many, their shape and smallest size, with the example each one replaces.

**Why this priority**: Only Adel can approve the words and take the photos. This gives him both as one
sitting each instead of a hunt through the site.

**Independent Test**: Check that every text a customer can meet is on the sheet and every example
photo is on the list.

**Acceptance Scenarios**:

1. **Given** the sheet of words, **When** Adel opens it, **Then** it has every text of the site and its
   emails in both languages, grouped by page, each with its name so a change can be asked for.
2. **Given** the list of photos, **When** the photographer reads it, **Then** each photo has its place,
   shape, smallest size, number and what to show, in the style already approved.

---

### User Story 8 - A person asks what the shop knows about them (Priority: P3)

Someone writes: "What do you keep about me? Please delete it." The owner runs one command with their
email. It gives a file with everything kept under that email and mobile, to send back. Run again to
erase, it removes the account, saved addresses, sign-ups, bookings and bags, and takes the name and
contact details off anything the shop must keep, such as an order needed for tax.

**Why this priority**: The data law gives people this right and 6 working days for the answer. It will
be rare, so it is not a page.

**Independent Test**: Create a person with orders, bookings, a review and a sign-up; get their copy;
erase them; search every part of the shop for their details.

**Acceptance Scenarios**:

1. **Given** a person's email, **When** the owner asks for a copy, **Then** one file holds their
   account, addresses, orders, payments, returns, bookings, reviews and sign-ups, and nobody else's.
2. **Given** the same person, **When** the owner erases them, **Then** it first shows what goes and what
   must stay and why, and waits for a typed yes.
3. **Given** they have an order on its way, a return not settled or money to pay, **When** the owner
   erases them, **Then** it refuses and says what to finish first.
4. **Given** it has run, **When** their email, mobile and name are searched, **Then** they are found
   nowhere in the shop, and reports still add up as before.

### Edge Cases

- A help link the owner removed or renamed: the page stays at its address, so old emails still work.
- A policy page saved empty: refused; each page keeps at least one part in both languages.
- The seller's details not typed yet: the Terms page and the email leave out what is missing instead of
  showing an example, and the launch check lists it.
- Two people edit the same page at once: the second to save is told that it changed, and loses nothing.
- A visitor with no script: every policy page reads in full, and no notice and no measuring happen.
- A visitor whose browser blocks Google or Meta: the shop works the same, with no error shown.
- The visitor changes language with the notice open: it follows the language; a choice covers both.
- An order paid online is confirmed after the visitor left: it is not counted as a purchase. The back
  office's reports have it.
- A cancelled or returned order: the count of purchases is not changed; the back office's reports are
  the truth about money.
- A piece with no photo or a very large one: the shared preview uses the shop's own picture or a smaller
  copy, never nothing.
- The launch check runs while the backend is stopped, or Paymob does not answer: it says what it could
  not check, and never that the shop is ready.
- A real order placed by a stranger during the trial: the clearing lists orders with real payments and
  refuses to remove them.
- The same mobile used by two people: a copy is made by email; a mobile is used only to find orders and
  bookings with no email, and these are shown before anything is erased.

## Requirements *(mandatory)*

### Functional Requirements

**Policy and help pages**

- **FR-001**: The site MUST have nine pages in English and Arabic: Delivery, Payment, Cancellation
  policy, Returns, Warranty, Made-to-measure orders, Care, Privacy and Terms. Their first words MUST
  state the rules the shop already follows (`docs/decisions.md`): what is paid and how; each
  governorate's fee; one delivery for an order; cancelling before and after production starts; 14 and
  30 days to return, who pays for the trip and 7 days for the money; custom sizes; a warranty of 2
  years against making faults for furniture and mattresses.
- **FR-002**: The pages MUST be drafts that Adel's lawyer can read as they are; every sentence that
  rests on a reading of the law MUST be on one list for the lawyer.
- **FR-003**: The Owner, and only the Owner, MUST be able to change each page's title and parts (a
  heading and its text, with paragraphs, lists and links), add, remove and reorder parts, in both
  languages, and the site MUST show a saved change within 5 minutes.
- **FR-004**: Each page MUST show the day its words last changed, and who changed them and when MUST be
  kept.
- **FR-005**: The Owner MUST be able to enter the seller's details once: legal name, address, phone,
  email, commercial register number and tax card number. Every place that shows them MUST use them, and
  MUST leave out one that is not entered.
- **FR-006**: The Delivery page MUST show each governorate's fee as checkout charges it, and MUST say to
  ask on WhatsApp where there is none.
- **FR-007**: The footer MUST link to all nine pages, and no link of the site, its emails or the back
  office MUST lead to "coming soon".
- **FR-008**: Each help page MUST end with a way to ask: WhatsApp, and the phone and email when entered.
- **FR-009**: The product page and the order's page MUST link to the Returns page where they state its
  rules.

**The order's terms**

- **FR-010**: Checkout MUST say, above the button that places the order, that placing it means agreeing
  to the terms and the returns policy, with links that do not lose what was typed.
- **FR-011**: The order's confirmation email MUST hold the seller's details, the days to change and to
  return the order, what cannot be returned, the warranty, and links to the policies.
- **FR-012**: The order MUST keep which version of the terms and of the returns policy applied when it was
  placed, and the back office MUST show its day and its words, also after the page has changed.

**Permission and measuring**

- **FR-013**: When a measuring or advertising account is set up, a first visit MUST show a notice that
  says what is asked and by whom, links to the Privacy page, and offers "Accept", "Decline" and
  "Choose". Accept and Decline MUST look alike and take one press each.
- **FR-014**: "Choose" MUST have one switch for measuring (Google Analytics) and one for advertising
  (Meta), both off to start with.
- **FR-015**: Before a yes, and after a no, nothing MUST be loaded from, sent to or stored for Google or
  Meta. The shop MUST work the same whatever is chosen.
- **FR-016**: The choice MUST be kept with its day for 6 months, hold for both languages, and be asked
  again when what is asked for changes.
- **FR-017**: A "Cookie choices" link in the footer MUST open the choices again; taking back a yes MUST
  stop the sending at once and remove what those services stored in the browser.
- **FR-018**: With a yes, these MUST be counted: public pages seen, a piece seen, a piece added to the bag,
  checkout started, an order placed, a consultation booked, a newsletter sign-up and a search. An order
  MUST be counted once, with its number, pieces and total in EGP.
- **FR-019**: No name, mobile, email, address, note, or private address of an order, payment or sign-in
  link MUST ever be sent. The pages for one customer (an order, a payment asked for, the account, signing
  in, unsubscribing) MUST send nothing.
- **FR-020**: The accounts' numbers MUST be settings of the server, so that staging and the live shop
  are measured apart, or not at all.

**Found and shared**

- **FR-021**: Every public page MUST have its own title and short description in both languages.
- **FR-022**: Every public page MUST have a preview for shared links: a photo of the page (the piece, the
  category, the look, or the shop's own picture), the title and the description, at a size that
  WhatsApp shows.
- **FR-023**: Search engines MUST be able to read who the shop is (name, contact, showroom with its
  hours), where a page sits in the shop, and for a piece its price, whether it can be ordered, delivery
  cost and return rules. What they read MUST match what the page shows.
- **FR-024**: The list of pages for search engines MUST include the nine pages; private pages MUST stay
  out of it.
- **FR-025**: Until the shop opens, search engines MUST be kept out, as today; opening it MUST be one
  setting.

**Opening the shop**

- **FR-026**: One command MUST check whether the shop is ready and say for each point whether it is
  done, what is missing and where to fix it: the seller's details; the showroom's address; the nine
  pages; a fee for each governorate; example pieces, photos, reviews and trial orders still there;
  pieces without Arabic words, photo or price; real payment keys; emails sent for real from the shop's
  own address; the final photo address; backups made and watched; the measuring accounts; search engines
  let in.
- **FR-027**: It MUST tell apart what stops the opening from what is only advised, MUST say when it could
  not check something, and MUST never show a secret.
- **FR-028**: It MUST end with what only a person can confirm.
- **FR-029**: One command MUST remove the trial data: trial orders with their payments, returns and
  requests, customers, bags, bookings, newsletter sign-ups, reviews, and the example pieces with their
  looks and collections. It MUST keep everything else, show both lists with counts first, and remove
  nothing without a typed confirmation and a backup made just before.
- **FR-030**: It MUST refuse when the shop is open to search engines or takes real payments, and when an
  order holds real money. It MUST remove everything or nothing.
- **FR-031**: The steps to open MUST be written down in order, with who does each: the domain, the photo
  address, the sending of emails, the alerts, the payment keys, the measuring accounts, clearing the
  trial data and letting search engines in; and how to go back if something fails.
- **FR-032**: After the move, the old address MUST lead to the same page at the new one, and every photo
  saved before it MUST show from the new photo address.

**Checked before opening**

- **FR-033**: Every kind of public page MUST be checked for speed and accessibility in both languages on
  a phone and a computer, as part of the checks every change goes through.

**A person's data**

- **FR-034**: The Owner MUST be able to get, with one command, one file with everything the shop keeps
  about a person.
- **FR-035**: The Owner MUST be able to erase a person: what need not be kept is removed, and what must
  be kept (orders and payments) loses the name, contact details and address. It MUST show what goes and
  what stays first, ask for a typed confirmation, and refuse while an order, return or payment of theirs
  is open.
- **FR-036**: The Privacy page MUST say, in plain words: who keeps the data, what is kept and why, for how
  long, who else receives it and in which countries, the person's rights, how to use them and that the
  answer comes within 6 working days.

**Words and photos**

- **FR-037**: There MUST be one sheet with every text a customer can meet, in English and Arabic side by
  side, grouped by page and email, made from the shop's own texts so that it is never out of date.
- **FR-038**: There MUST be one list of the photos to take, with each one's place, shape, smallest size
  and content, covering every example photo in `design/PHOTO-SOURCES.md` and what each piece needs.

### Key Entities

- **Page**: one of the nine policy and help pages: its title and parts in both languages, the day it last
  changed and who changed it.
- **Seller's details**: the legal name, address, phone, email, commercial register number and tax card
  number of the business, entered once.
- **Agreed terms**: on an order, the days of the versions of the terms and returns policy that applied.
- **Cookie choice**: on the visitor's own device: a yes or no for measuring and for advertising, and its
  day.
- **Launch check**: a list of points, each done, missing, advised or not checked, worked out each time and
  kept nowhere.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From any page, a visitor reaches the returns rules in 1 press, in either language, and 0
  links of the site or its emails lead to "coming soon".
- **SC-002**: The Owner changes a sentence of a policy in both languages in under 3 minutes without help,
  and the site shows it within 5 minutes.
- **SC-003**: 100% of placed orders get an email with the seller's details as entered, the return days and
  the warranty, and show in the back office which version of the terms applied.
- **SC-004**: In every test without a yes, 0 requests go to Google or Meta and 0 of their cookies exist;
  after taking back a yes, the same from the next moment.
- **SC-005**: In every test of an order with a yes (paid online, cash on delivery, its page reopened),
  it is counted exactly once with the right total, and 0 of the sent addresses or texts hold personal
  details or a private link.
- **SC-006**: Every kind of public page shows a photo, its own title and a line when shared, in both
  languages, and has no error in Google's test for pieces and shops.
- **SC-007**: On a shop with every fault planted (one of each point of FR-026), the launch check finds
  100% of them, and on a ready shop it reports none.
- **SC-008**: After clearing the trial data, 0 trial orders, customers or example pieces are left, and 100%
  of the real pieces, words, photos, fees and accounts are unchanged.
- **SC-009**: Every kind of public page shows its main content in under 2.5 seconds on a mid-range phone
  over 4G, with the notice open and with measuring on, and has no serious accessibility problem.
- **SC-010**: Someone following the written steps moves a trial server to a new address in under 1 hour
  of work, not counting waiting for the domain.
- **SC-011**: For a test person with something in every part of the shop, their copy holds 100% of it, and
  after erasing them their name, email and mobile are found 0 times.

## Assumptions

- Features 001 to 005 are merged. Staging runs 001 to 004 and is not touched while Adel is away; what
  needs it, or an outside account, is listed for him.
- **The law** was read in English translations on 1 Jan 2027: the Consumer Protection Law (181 of 2018)
  and summaries of the Personal Data Protection Law (151 of 2020) and its regulations (Decree 816 of
  2025, in full force since November 2026). The pages and the lawyer's list say what each rests on.
  Casamia's lawyer confirms, in particular:
  - that a piece made to order in a standard size is "made to the consumer's order" (Article 41), so it
    is not returned without a fault;
  - that the customer may pay for the trip back (Article 40);
  - what the right to change an order within 7 working days (Article 38) means for a piece already in
    production, and for keeping up to 30%;
  - which pieces are lasting goods with a 2-year warranty (Article 22);
  - whether an email in English needs its Arabic beside it (Article 5);
  - which licences the shop needs for keeping customers' data, sending a newsletter, and storing data
    outside Egypt (the server, the photo storage and the email service are abroad), and whether it needs
    a data protection officer.
- **Real money and a real launch stay Adel's.** This feature prepares; Adel opens the shop.
- **Google Analytics and Meta Pixel** are the services chosen on 15 Dec 2026. Adel creates both accounts.
  Measuring from the visitor's browser only; nothing is sent from the server.
- **Invoices and e-receipts** stay outside the site (`docs/decisions.md`, Orders and money 7).
- **The logo** and the photoshoot come later; the shop's picture for shared links uses an approved
  photo and the name until then.
- **Example pieces** are those the example catalogue loads, known by their web addresses.
- **The back office's words** stay in English and are not on the sheet of words.
- The looks of the pages, the notice and the form, and how their data is kept, are picked as recommended
  while Adel is away and listed in each pull request for his review.

**Out of scope for this feature**: buying the domain, the accounts and the photoshoot themselves; the
logo; updating staging; a separate contact page (the footer, the Terms page and the end of each help page
hold the contact); a blog or "about us" page; sending adverts or a product feed to Google or Meta; counting
from the server; a page for a person's data in the account; automatic WhatsApp messages; an installment
line under prices; hiding the product form's unused fields; e-receipts.
