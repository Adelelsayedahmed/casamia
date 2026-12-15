# Feature Specification: Store foundation

**Feature Branch**: `001-store-foundation` (each of the 7 phases lands on its own branch and pull
request, in order; see `docs/phases.md`)

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "Store foundation as described in docs/phases.md (feature 001)."

This feature builds what Casamia's store needs before any product can be sold: a checked
codebase, a commerce backend set up for Egypt, a bilingual (English/Arabic) storefront with the
approved homepage, and a store that runs on one portable server with nightly backups and a
staging address. It is delivered in the 7 phases of `docs/phases.md`. Each user story below names
the phase that delivers it.

## Clarifications

### Session 2026-12-05

- Q: If the backend is down and the storefront has no saved copy of the rooms and collections yet,
  what should the homepage, navigation and footer show in their place? → A: The last saved copy
  if there is one; otherwise the room and collection cards and links are left out while every
  other section still shows. No room data in storefront code.
- Q: How should the desktop header show the rooms and collections created in the admin? → A:
  Deferred by Adel: decided from visual examples (screenshots of each layout) when the header is
  built in phase 3, before it is built. (The structure answer below proposes the header's words;
  the final words and the look of the menus are both picked from examples.)
- Q: The footer's newsletter box has nowhere to save emails yet; what should it do until it can?
  → A: Keep it. In this feature it checks the email and shows a thank-you but saves and sends
  nothing; it is made fully working (sign-ups saved, emails sent) in the first feature that adds
  email sending.
- Q: When the sale's end date has passed, what should happen to the sale banner and the top bar's
  sale line? → A: The end date is optional. When a date is set and has passed, both are removed;
  with no date, both stay until changed in the content.
- Q: Casamia will also sell mattresses, tableware, tables and TV units; which structure should the
  menu and homepage use? → A: Own lines, like Ariika (option B). Header: Furniture · Mattresses ·
  Tableware · Textiles · Decor · Bespoke · Showroom · Sale. Furniture is organised by room
  (Living, Bedroom, Dining, Outdoor, Storage), with tables and TV units inside the rooms.
  Mattresses and Tableware get their own homepage spots: a Mattresses banner and a "For the
  table" section. Adel then made this a starting proposal, kept flexible: he confirms or changes
  the header words, the groups and the two new homepage spots after seeing design samples (header
  in phase 3, homepage in phase 4).

## User Scenarios & Testing *(mandatory)*

Actors: the **visitor** (a shopper on phone or desktop, in English or Arabic), the **owner** (Adel,
signed in to the admin), and the **engineer** (Adel, building and running the store).

### User Story 1 - Every change is checked before it lands (Priority: P1) · Phase 1

The engineer proposes a change. Before it can be merged, it is checked automatically for code
style, type errors, failing tests and broken builds. A change with any failure, or with a skipped
test, cannot be merged.

**Why this priority**: every later phase depends on this safety net. Without it, the high test bar
(99% coverage, no workarounds) cannot be enforced.

**Independent Test**: open a change with a deliberate style error, then a type error, then a
failing test, then a broken build; each one blocks the merge. A clean change passes.

**Acceptance Scenarios**:

1. **Given** a clean checkout, **When** the engineer runs install, lint, typecheck, test and build
   from the repository root, **Then** all five succeed.
2. **Given** a proposed change with a lint error, a type error, a failing test or a failing build,
   **When** the automatic checks run, **Then** the change is marked failed and cannot be merged.
3. **Given** a machine with a runtime older than the required minimum, **When** the engineer
   installs, **Then** installation stops with a clear message naming the required version.

---

### User Story 2 - The owner signs in to a store set up for Egypt (Priority: P1) · Phase 2

The owner opens the admin, signs in with the owner account, and finds the store already set up:
prices in EGP, the Egypt region, delivery zones for all 27 governorates (English and Arabic
names), a "Workshop" stock location, the "Casamia web" sales channel, and the starting categories
with English and Arabic names: the groups Furniture, Mattresses, Tableware, Textiles and Decor,
and inside Furniture the rooms Living, Bedroom, Dining, Entrance and Outdoor. Categories can then be
added, edited, reordered and hidden from the admin.

**Why this priority**: the storefront and every later feature (catalogue, cart, delivery fees)
build on this data.

**Independent Test**: start the local database and backend, run the setup script, sign in to the
admin as the owner, and see the region, governorates and categories.

**Acceptance Scenarios**:

1. **Given** an empty database and owner credentials in the configuration, **When** the setup
   script runs, **Then** the store (EGP), region Egypt, 27 governorates with correct codes and
   Arabic names, the 10 starting categories (5 groups, 5 rooms) in order with Arabic names, the
   stock location, the sales channel, the storefront access key and the owner account all exist.
2. **Given** a database already set up, **When** the setup script runs a second and third time,
   **Then** every count stays the same (nothing duplicated).
3. **Given** a database with part of the data, **When** the setup script runs, **Then** only the
   missing parts are added.
4. **Given** the owner credentials are missing from the configuration, **When** the setup script
   runs, **Then** it stops with a clear message and changes nothing.
5. **Given** the storefront access key, **When** the storefront asks the backend for
   categories, **Then** it gets the active categories in admin order; without the key the request is refused.
6. **Given** the admin sign-in page, **When** the owner signs in with the right password, **Then**
   the admin opens; with a wrong password it refuses.

---

### User Story 3 - A visitor gets the site in their language (Priority: P1) · Phase 3

A visitor opens the site. They land on English or Arabic: their saved choice first, then their
browser's language, then English. Arabic reads right to left with the whole layout mirrored. Every
page has the top bar, header and footer (no floating WhatsApp button: Adel, 13 Dec 2026); on a phone the menu opens as a
full-screen overlay. Switching language keeps them on the same page. Links to pages not built yet
lead to a branded "coming soon" page, and unknown addresses to a branded 404.

**Why this priority**: it is the frame every page sits in, and Arabic/RTL is far cheaper to build
in from the start than to retrofit.

**Independent Test**: open the root address with different saved choices and browser languages,
switch language on a page, open the phone menu, and visit an unknown address, in both languages
at phone and desktop widths.

**Acceptance Scenarios**:

1. **Given** a saved language choice, **When** the visitor opens the root address, **Then** they
   go to that language, whatever the browser prefers.
2. **Given** no saved choice and a browser that prefers Arabic, **When** the visitor opens the
   root address, **Then** they go to the Arabic site; any other browser language goes to English.
3. **Given** an address without a language (e.g. `/showroom`), **When** it is opened, **Then** the
   visitor is sent to the same page with a language; an unsupported language (e.g. `/fr/...`)
   shows the branded 404.
4. **Given** the visitor is on any page, **When** they switch language, **Then** they stay on the
   same page in the other language and the choice is remembered.
5. **Given** the Arabic site, **When** any page loads, **Then** the page is declared Arabic and
   right-to-left and the layout is mirrored; the English site is declared English and
   left-to-right.
6. **Given** a phone, **When** the visitor opens the menu, **Then** it fills the screen, keeps
   keyboard focus inside, and closes on Escape and on choosing a link.
7. **Given** the visitor scrolls down, **When** the page moves past the top, **Then** the header
   turns from transparent to solid.
8. **Given** a WhatsApp number is configured, **When** the visitor taps WhatsApp in the footer's
   Contact column, **Then** a WhatsApp chat with that number opens; with no number configured the
   link is not shown (no floating WhatsApp button: Adel, 13 Dec 2026).
9. **Given** the footer newsletter box, **When** the visitor subscribes with an empty or invalid
   email, **Then** a message in their language shows; with a valid email a thank-you shows, and
   nothing is saved or sent in this feature.

---

### User Story 4 - A visitor browses the homepage (Priority: P2) · Phase 4

A visitor scrolls the homepage: a full-screen photo slideshow, the cinematic sale banner, then
the category sections (to start: Rooms, the Mattresses banner, Storage, "For the table" and
Textiles & Decor, kept and ordered as the owner picks from design samples) and "Picked for you",
mostly rows of large photo cards with short captions, and product prices shown in the visitor's
language.

**Why this priority**: the homepage is the brand's first impression and the approved design.

**Independent Test**: open the homepage in both languages at phone and desktop widths, with and
without reduced motion, and compare each section with the approved design.

**Acceptance Scenarios**:

1. **Given** the homepage loads, **When** the hero appears, **Then** it shows the first of 4
   photos with its caption, the two-line line and the counter "01/04", loads only that first photo
   up front, and cross-fades to the next photo on a timer.
2. **Given** the visitor switches to another browser tab, **When** they come back, **Then** the
   slideshow has paused while hidden.
3. **Given** the visitor scrolls to the sale banner, **When** it enters the screen, **Then** the
   frame grows from inset to full width, the lines rise in, and its 3 photos play with a counter
   and progress bars.
4. **Given** any number of rooms from 1 to 8, **When** the Rooms section renders, **Then** the
   card grid looks right (layouts for 3, 5 and 6 rooms are shown to the owner for approval).
5. **Given** the Arabic site, **When** "Picked for you" renders, **Then** prices read "48,000 ج.م";
   on the English site "EGP 48,000".
6. **Given** reduced motion is on, **When** the homepage loads, **Then** the hero and sale banner
   show still photos and nothing zooms, pans or moves.
7. **Given** the owner kept the Mattresses banner and "For the table" after seeing the design
   samples, **When** the visitor reaches them, **Then** the banner shows one photo, one line and
   a link to Mattresses, and "For the table" shows tableware cards whose captions say what each
   holds, in both languages.

---

### User Story 5 - A visitor books a free consultation and finds the showroom (Priority: P2) · Phase 5

A visitor reads the made-to-measure banner and the designer's note, taps "Book a free
consultation", and fills in a short drawer: where to meet, what they are planning, a day and time,
and their name and mobile. They see a personal thank-you. Further down they find the showroom
(photo, address, opening hours) and a few customer reviews just before the footer.

**Why this priority**: the consultation is how most made-to-order sales begin; the showroom and
reviews build trust.

**Independent Test**: open the drawer from every "Book a free consultation" link, submit it empty,
with a bad mobile and with valid details, in both languages; check the showroom and reviews
sections with 0, 1 and many reviews.

**Acceptance Scenarios**:

1. **Given** any "Book a free consultation" link, **When** the visitor taps it, **Then** the
   booking drawer opens with keyboard focus kept inside; it closes on Escape, on the dimmed
   background and on Close.
2. **Given** the drawer, **When** the visitor submits without a name or with a mobile that is not
   a valid Egyptian number, **Then** a clear message in their language shows on that field and
   nothing is submitted.
3. **Given** an email is entered, **When** it is not a valid address, **Then** a message shows; an
   empty email is accepted.
4. **Given** valid details, **When** the visitor submits, **Then** a thank-you shows with their
   first name, the place, day and time, and nothing is sent anywhere in this feature.
5. **Given** the day picker, **When** it opens, **Then** it offers the next 14 days from tomorrow,
   Fridays included, all at once as two weeks of seven, and the times 11 am, 1 pm, 3 pm, 5 pm and 7 pm (Adel, 13 Dec 2026).
6. **Given** reviews exist in the content source, **When** the reviews section renders, **Then**
   it shows them in the layout the owner chose, with only names or initials (never phone or
   email), long text wraps, and Arabic reviews read right to left; with no reviews the section is
   hidden.

---

### User Story 6 - The owner's categories and collections drive the storefront (Priority: P2) · Phase 5

The owner adds a new room in the admin, gives it a photo and an Arabic name, and places it on the
homepage. Within minutes it appears on the homepage, in the navigation and in the footer, with no
code change. Hiding, reordering or deleting it in the admin changes the site the same way.

**Why this priority**: Adel decided categories (groups and rooms) and collections are managed from
the admin, never hard-coded; this is what makes that true.

**Independent Test**: create, reorder, hide and delete a category and a collection in the admin, and
check the homepage, navigation and footer in both languages; stop the backend and reload.
(Collections moved to feature 002, Adel, 11 Dec 2026: in feature 001 this story covers
categories.)

**Acceptance Scenarios**:

1. **Given** the owner creates a room in the admin and places it in a homepage section, **When**
   the storefront next refreshes (at most 5 minutes), **Then** the room appears in that section,
   the navigation and the footer, with its Arabic name on the Arabic site.
2. **Given** the owner reorders or hides categories, **When** the storefront refreshes, **Then**
   the site follows the new order and hidden categories disappear; deleted ones disappear.
3. **Given** a category without a photo or without an Arabic name, **When** it is shown, **Then** it
   falls back gracefully (no broken image, no empty label).
4. **Given** the backend is down or too slow and the storefront has a saved copy of the categories
   and collections, **When** a visitor opens the homepage, **Then** the page renders in full from that
   copy and the failure is logged once.
5. **Given** the backend is down and the storefront has no saved copy yet, **When** a visitor
   opens the homepage, **Then** the category and collection cards and links are left out, every other
   section still shows, and the failure is logged once.

---

### User Story 7 - The engineer runs the whole store from one portable package (Priority: P3) · Phase 6

The engineer starts the entire store on a laptop or any server with one deployment file and one
settings file: the secure web front, the storefront, the backend, the background worker, the
database, the cache and the backup job. Every night the database is backed up off-site and kept
for 30 days, and a restore script brings it back.

**Why this priority**: it is what keeps the store movable off the free server in about an hour,
and protects the data.

**Independent Test**: start the full package on a laptop, open the storefront and the admin
through the secure web front, run a backup by hand, and restore it into an empty database.

**Acceptance Scenarios**:

1. **Given** the deployment file and a complete settings file, **When** the engineer starts the
   store, **Then** every service reports healthy and the storefront, admin and category list respond.
2. **Given** a required setting is missing, **When** the store starts, **Then** the affected
   service stops at once with a message naming the missing setting.
3. **Given** the nightly backup runs, **When** it finishes, **Then** a valid compressed backup is
   in off-site storage, and backups older than 30 days are deleted.
4. **Given** a backup and an empty database, **When** the restore script runs, **Then** the
   database has the same record counts as when it was backed up.
5. **Given** the worker service, **When** it runs, **Then** it does not serve the admin; the
   backend server does.

---

### User Story 8 - The team sees the store on a staging address (Priority: P3) · Phase 7

After each merge to the main line, the store's packages are built for both common server processor
types and published. The staging server pulls them and shows the site over a secure connection. A
written guide explains how to set up the server and how to move to another host in under an hour.

**Why this priority**: it closes the loop from code to a running store and proves portability.

**Independent Test**: merge a change, see both packages published, open the staging address over
a secure connection in both languages, and sign in to the admin.

**Acceptance Scenarios**:

1. **Given** a merge to the main line, **When** the build runs, **Then** packages for both
   processor types are published, tagged with the change's id and "main"; other branches publish
   nothing.
2. **Given** the staging server, **When** the post-deploy check runs, **Then** the secure
   connection is valid, the English and Arabic sites respond, the admin sign-in page responds and
   the security headers are present.
3. **Given** the staging address, **When** anyone opens it, **Then** the site shows without a
   password, and it tells search engines not to index it.

---

### Edge Cases

- A saved language value that is not "en" or "ar" is ignored; the browser language rule applies.
- Browser language "ar-EG" or any Arabic variant goes to Arabic; "fr", "de" and others go to
  English. The 404 for an unsupported language prefix is shown in English.
- A page address in a supported language that does not exist shows the branded 404 in that
  language.
- 0 cards in a homepage section: the section is not shown. 1 to 8 cards: the grid adapts; more than
  8 still renders without breaking the layout.
- A category with no products yet does not show "0 pieces"; the piece count appears only when it is
  above zero.
- A category or collection without a photo or Arabic name falls back gracefully (the exact fallback
  look is approved by the owner).
- The sale's end date is set and that day has ended (Egypt time): the sale banner and the sale
  line in the top bar are removed; on the end date itself they still show. No end date set: both
  show, without any date text.
- No reviews: the reviews section is hidden. A very long review wraps without breaking the layout.
  A review in Arabic on the English site reads right to left.
- No WhatsApp number or Instagram handle configured: that button or link is not shown.
- Showroom address and opening hours not yet decided: placeholders from the site's content are
  shown (admin content since 11 Dec 2026, like the WhatsApp number).
- Backend down or slow: category and collection cards and links come from the last saved copy; with
  no saved copy (e.g. right after a restart) they are left out and every other section still
  shows. The failure is logged once, not on every request.
- Booking drawer: mobile typed with a leading 0, spaces or dashes is still accepted when the
  digits form a valid Egyptian mobile number.
- Booking drawer: a visitor abroad picks their country's code from the short list, or picks
  "Other countries", which loads the rest on demand. If the other countries cannot be loaded,
  the short list and the "Other countries" entry stay, to try again.
- Booking drawer: the mobile field takes no more digits than a number can have (Adel, 12 Dec
  2026): one more digit is refused, and a longer paste is cut at its end.
- Booking drawer: the mobile field keeps digits only (Adel, 12 Dec 2026): anything else typed or
  pasted is dropped, and Arabic digits become Western ones. A pasted number that starts with "+"
  and the code picked loses that code; a number that starts with 00 carries its own country code.
- Very large prices (e.g. EGP 1,250,000) and zero format correctly in both languages.
- Very wide screens (2560 px): content stays capped at 1800 px with larger type; nothing scrolls
  sideways at 375, 768, 1440 or 2560 px.
- Setup script run on partial data adds only what is missing; run with missing owner credentials
  it fails before changing anything.
- Backups older than 30 days are deleted; newer ones are kept.

## Requirements *(mandatory)*

### Functional Requirements

**Engineering base (Phase 1)**

- **FR-001**: The storefront, the commerce backend and the shared packages (design tokens, shared
  settings) MUST live in one repository, using the stack fixed in `docs/decisions.md`.
- **FR-002**: One root command each MUST run install, lint, typecheck, test and build for the whole
  repository.
- **FR-003**: Every proposed change MUST be checked automatically (lint, typecheck, tests, build);
  a change with any failed check, failed test or skipped test MUST NOT be mergeable.
- **FR-004**: The required runtime version MUST be pinned, and an older runtime MUST be refused
  with a clear message. Every dependency MUST be pinned to an exact version.
- **FR-005**: Settings MUST come from environment configuration, documented in an example file;
  real settings files MUST never be committed.

**Commerce backend and Egypt setup (Phase 2)**

- **FR-006**: The backend MUST provide the commerce admin dashboard with an owner account created
  from configured credentials.
- **FR-007**: A setup script MUST create: the store priced in EGP; the "Casamia web" sales
  channel; a storefront access key; the Egypt region; the "Workshop" stock location; delivery zones
  for all 27 governorates with their official codes and English and Arabic names; and the starting
  categories with web-address names, order, and English and Arabic names: the groups Furniture,
  Mattresses, Tableware, Textiles and Decor, and inside Furniture the rooms Living, Bedroom,
  Dining, Entrance and Outdoor (Entrance replaced Storage, Adel, 11 Dec 2026). These are a starting set; the owner can change them in the admin
  after seeing the design samples.
- **FR-008**: The setup script MUST be safe to run any number of times: it adds only what is
  missing and never duplicates. It MUST fail clearly, before changing anything, when the owner
  credentials are missing. After its first run on a database it MUST NOT re-create a starting
  category, delivery zone or Arabic name the owner deleted (Adel, 13 Dec 2026).
- **FR-009**: The backend MUST list active categories, in admin order, only to callers presenting the
  storefront access key, and refuse all others.
- **FR-010**: The backend MUST use the shared cache and job queue when one is configured, and MUST
  still run without it for local development.
- **FR-011**: The local database and cache MUST start with one command; the apps run directly on
  the engineer's machine.

**Storefront frame (Phase 3)**

- **FR-012**: Every storefront page MUST exist in English under `/en/...` and in Arabic under
  `/ar/...`.
- **FR-013**: The root address MUST send the visitor to their saved language, otherwise to Arabic
  when the browser prefers Arabic, otherwise to English.
- **FR-014**: An address without a language MUST redirect to the same page with a language; an
  unsupported language prefix MUST show the branded 404.
- **FR-015**: Each page MUST declare its language and reading direction; the Arabic site MUST read
  right to left with the layout mirrored. Styling MUST use direction-neutral (start/end) rules
  only, and an automated check MUST reject left/right-specific styling.
- **FR-016**: A language switch on every page MUST keep the visitor on the same page and remember
  the choice.
- **FR-017**: All customer-facing text MUST come from per-language message files. Every entry MUST
  exist in both languages and none may be empty. Arabic is drafted by the agent and reviewed by
  the owner.
- **FR-018**: Brand copy MUST NOT mention "Cairo"; an automated check MUST scan both languages.
- **FR-019**: Prices MUST be shown as "EGP 48,000" in English and "48,000 ج.م" in Arabic, including
  zero and very large amounts.
- **FR-020**: The design tokens of the approved homepage (colours, type families, gutters, the
  1800 px content cap and larger type above 1800 px) MUST be defined once and shared.
- **FR-021**: The top bar MUST show the sale line and rotate the brand lines with a slow fade, and
  MUST stop rotating when reduced motion is on.
- **FR-022**: The header MUST be transparent over the hero and turn solid on scroll, with word
  navigation (to start: Furniture, Mattresses, Tableware, Textiles, Decor, Bespoke, Showroom,
  Sale; the owner picks the final words from design samples in phase 3). The group words MUST
  come from the admin's categories, in admin order, so they change without a code change. The
  header also shows the language switch, Search, Account and Bag (0). On phones it MUST show
  "Menu" and "Bag (0)", and the menu MUST open as a full-screen overlay that keeps keyboard focus
  inside and closes on Escape and on choosing a link.
- **FR-023**: The footer MUST show the newsletter sign-up, the Shop, Help and Contact columns, the
  large wordmark, "© <year> Casamia", small monochrome outlined payment badges (Visa, Mastercard,
  meeza, Apple Pay, valU) and Privacy · Terms.
- **FR-024**: The newsletter sign-up MUST check the email and show a message in the visitor's
  language when it is empty or not valid, and a thank-you when it is valid. In this feature it
  saves and sends nothing.
- **FR-025**: The footer's WhatsApp link MUST open a chat with the configured number and MUST be
  hidden when no number is configured. The Instagram link follows the same rule. There is no
  floating WhatsApp button (Adel, 13 Dec 2026: its logo is not premium).
- **FR-026**: There MUST be a branded 404 page and a branded "coming soon" page in both languages.
  Every link MUST lead to a built page, a section of the current page, or the "coming soon" page;
  there are no dead links.

**Homepage (Phases 4 and 5)**

- **FR-027**: The homepage MUST show its sections in the order of `docs/homepage-design.md`: hero,
  sale banner, Rooms, Storage, Textiles & Decor, Picked for you, made-to-measure banner and
  designer spread, the showroom, customer reviews, then the footer, plus the new Mattresses banner
  and "For the table" section. The owner picks from design samples in phase 4 whether each is
  kept and where it goes (proposed: the Mattresses banner after Rooms, "For the table" after
  Storage). Copy follows that
  document.
- **FR-028**: The hero MUST be a full-screen cross-fading slideshow of 4 photos with a caption per
  photo, the two-line serif line and a "01/04" counter. Only the first photo loads up front; the
  slideshow MUST pause while the browser tab is hidden.
- **FR-029**: The sale banner MUST show 3 photos with slow zoom and pan, grow from inset to full
  width on scroll, raise its lines in, and show a counter and progress bars. The sale's end date
  is optional. When set, the banner shows it (e.g. "Until 31 January"), and once that day has
  ended (Egypt time) the sale banner and the top bar's sale line MUST be removed. With no end
  date, both show until changed in the content, with no date text.
- **FR-030**: Rooms, Storage, "For the table" (tableware) and Textiles & Decor MUST each be a head
  row (serif title and a small underlined link) over photo cards with short captions, and MUST
  look right with any number of cards (checked with 1 to 8). Card captions MUST say what a
  category holds (e.g. "Sofas, armchairs, TV units"), so the homepage shows the full range. If
  kept, the Mattresses banner MUST be one large photo with one short line and a link to
  Mattresses.
- **FR-031**: "Picked for you" MUST show product cards with name, material line and price
  formatted per language.
- **FR-032**: The made-to-measure banner MUST show one photo and one line only, followed by the
  designer spread with photo, quote, short text and a "Book a free consultation" button.
- **FR-033**: Every "Book a free consultation" link MUST open the booking drawer: where to meet
  (showroom, home, video call), what is planned (one piece, a room, a whole home), a day (the next
  14 days from tomorrow, Fridays included, shown at once as two weeks of seven) and a time (11 am, 1 pm, 3 pm, 5 pm, 7 pm) (Adel, 13 Dec 2026), full
  name, mobile with a country code list that starts on +20 (Adel, 12 Dec 2026), optional email and
  a note. Name and a valid mobile are required, an Egyptian one or one from another country;
  an email, if given, MUST be valid. Messages MUST appear in the visitor's language. The drawer
  MUST keep keyboard focus inside and close on Escape, the dimmed background and Close.
- **FR-034**: Submitting a valid booking MUST show a thank-you with the visitor's first name, place,
  day, time and mobile. In this feature nothing is sent or stored.
- **FR-035**: The showroom section MUST show its title, one line, one wide photo (square on
  phones), and the address and opening hours from the site's content (admin-editable, Adel, 11 Dec 2026).
- **FR-036**: The customer reviews section MUST sit just before the footer, in a quiet layout the
  owner picks from 2 to 3 options. It MUST show names or initials only, MUST be hidden when there
  are no reviews, and MUST be able to switch to approved reviews picked in the admin later without
  changing the section.
- **FR-037**: Every image MUST have alt text in both languages.
- **FR-038**: With reduced motion on, nothing on any page may slide, zoom, pan or parallax.
- **FR-039**: Admin-editable homepage content (hero slides, sale banner, top-bar lines, "Picked for
  you", homepage reviews, and anything else listed as "Admin" in `docs/content-model.md`) MUST be
  read through one content source with English and Arabic values, so the admin content page
  (feature 005) can take it over without changing the sections.

**Categories and collections from the admin (Phase 5)**

Collections moved to feature 002 (Adel, 11 Dec 2026): no approved design shows them yet, and
their first use, Picked for you, needs products. In feature 001, FR-040 to FR-043 apply to
categories.

- **FR-040**: The category and collection cards on the homepage, the navigation and the footer MUST
  come from the categories and collections defined in the admin, in admin order, with photo and
  English and Arabic names. No category or collection may be hard-coded in the storefront.
- **FR-041**: A category or collection added, changed, reordered, hidden or deleted in the admin MUST be
  reflected on the storefront within 5 minutes, without a code change or redeploy.
- **FR-042**: When the backend is unavailable or slow, the storefront MUST still render every page.
  Category and collection cards and links MUST come from the last copy it received; when it has none,
  they MUST be left out while every other section shows. The storefront MUST NOT contain its own
  list of categories or collections. The failure MUST be logged once.
- **FR-043**: A category or collection without a photo or Arabic name MUST fall back gracefully.

**Production package and backups (Phase 6)**

- **FR-044**: The whole store (secure web front, storefront, backend server, backend worker,
  database, cache, backup job) MUST be described by one deployment file and one settings file,
  with persistent data kept in named storage.
- **FR-045**: The site, the admin and the backend interface MUST be served over HTTPS on hostnames
  set in the settings file, with a temporary hostname until the domain exists.
- **FR-046**: The admin MUST be served by the backend server only, never by the worker.
- **FR-047**: Every service MUST report its own health and run with least privileges. A service
  missing a required setting MUST stop at once with a message naming it.
- **FR-048**: The database MUST be backed up every night, compressed, to off-site object storage;
  backups older than 30 days MUST be deleted. A restore script MUST restore a backup into an
  empty database with identical record counts.
- **FR-049**: Every setting MUST be documented in the deployment's example settings file.

**Staging (Phase 7)**

- **FR-050**: Each merge to the main line MUST build the storefront and backend packages for both
  ARM and x86 servers and publish them, tagged with the change's id and "main". Other branches MUST
  NOT publish.
- **FR-051**: The full end-to-end and accessibility suite MUST run automatically against the built
  storefront and backend.
- **FR-052**: A written guide MUST cover creating the free server, installing, opening the web
  ports, copying the deployment and settings files, starting the store, restoring a backup, and
  moving to another host in under an hour.
- **FR-053**: A post-deploy check MUST confirm a valid HTTPS certificate, English and Arabic home
  pages responding, the admin sign-in page responding, the security headers present, and the
  "do not index" signal present.
- **FR-054**: The staging site MUST be open to anyone with its address, with no password, and
  MAY show the mockup's placeholder photos (Unsplash and Pinterest) and placeholder reviews. It
  MUST tell search engines not to index it until launch.

**Quality and decision gates (every phase)**

- **FR-055**: Each phase MUST ship, in the same pull request, automated tests that cover every
  "done when" item, edge case and error path listed for it in `docs/phases.md`: unit, integration,
  end-to-end (English and Arabic, phone and desktop widths) and accessibility.
- **FR-056**: Test coverage MUST be at least 99% of lines, branches, functions and statements, and
  100% for code that computes or formats money, enforced automatically.
- **FR-057**: No test workarounds: no skipped, weakened or deleted tests, no expected values changed
  to fit, no coverage exclusions, no mocking the code under test, no test-only code paths, no
  lowered thresholds. When a test cannot pass honestly, work stops and the owner is asked.
- **FR-058**: Before building or visibly changing a section or page, the agent MUST show the owner
  the options and wait for the owner's pick. A front-end phase is done only when the owner approves it.
- **FR-059**: For every text, image, link, promotion and setting a section shows, the agent MUST ask
  the owner whether it is admin-editable or fixed, and record the answer in
  `docs/content-model.md`.
- **FR-060**: Before creating or changing any data model (including how governorates,
  categories (groups and rooms), collections and their Arabic names, photos, homepage section and
  visibility are stored, and whether a product can sit in more than one category), the
  agent MUST show the owner the design with options and wait for approval.

### Key Entities *(include if feature involves data)*

- **Store**: the Casamia store; one currency (EGP); one sales channel ("Casamia web").
- **Region**: Egypt; the store's only selling region.
- **Governorate (delivery zone)**: one of Egypt's 27 governorates; official code, English name,
  Arabic name. Fees are not set in this feature.
- **Category**: a way to shop, added and managed in the admin. Either a group (to start:
  Furniture, Mattresses, Tableware, Textiles, Decor) or a room inside Furniture (to start: Living,
  Bedroom, Dining, Entrance, Outdoor). English and Arabic names, web-address name, parent group,
  order, visibility, photo, and the homepage section it appears in (or none).
- **Collection**: a group of products for an edit or campaign (e.g. Picked for you); same display
  attributes as a category. Managed in the admin.
- **Stock location**: "Workshop", where stock is held.
- **Storefront access key**: the key the storefront presents to read store data.
- **Owner account**: the admin account created from configured credentials.
- **Homepage content**: hero slides, sale banner (photos, text, link, optional end date), top-bar
  lines, Picked for you products and homepage reviews, each in English and Arabic, read through
  one content source.
- **Review (placeholder)**: reviewer name or initials, text, language. Placeholder only in this
  feature.
- **Consultation request**: place, plan, day, time, name, mobile, optional email, note. Collected
  in the form only; not stored in this feature.
- **Newsletter sign-up**: email and the visitor's language. Collected in the form only; not stored
  in this feature.
- **Database backup**: a nightly compressed copy in off-site storage, kept 30 days.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of first visits land on the right language by the rule (saved choice, then
  browser, then English), and switching language keeps the visitor on the same page in one tap.
- **SC-002**: At 375, 768, 1440 and 2560 px wide, in both languages, no page scrolls sideways and
  the header and footer are fully visible.
- **SC-003**: On a mid-range phone over 4G, the homepage's main photo is visible in under 2.5
  seconds, and it is the largest element on first view.
- **SC-004**: An automated accessibility audit finds zero serious or critical issues on every page,
  in both languages, at phone and desktop widths (overall score at least 90), and a keyboard alone
  reaches every link and button with a visible focus mark.
- **SC-005**: A category or collection added, renamed, reordered, hidden or deleted in the admin shows
  correctly on the homepage, navigation and footer within 5 minutes, with no code change.
- **SC-006**: With the backend stopped, 100% of storefront pages still load for visitors: in full
  when a saved copy of the categories and collections exists, and without only the category and
  collection cards and links when none does.
- **SC-007**: With reduced motion on, nothing on any page moves.
- **SC-008**: After the setup script runs 3 times, there is exactly 1 store, 1 region, 27
  governorates, 10 starting categories (5 groups, 5 rooms) and 1 owner account.
- **SC-009**: A restored backup has the same record count in every table as the original, and no
  backup older than 30 days remains.
- **SC-010**: Following the written guide, the store can be moved to a new server in under 1 hour.
- **SC-011**: 0 changes are merged with a failing or skipped test; coverage stays at or above 99%
  (100% for money code) on every merge.
- **SC-012**: A first-time visitor on a phone can fill in and submit the consultation request in
  under 2 minutes. Measured as: at most 4 steps, at most 3 required answers (name, mobile, day and
  time), and one timed run by the owner on a phone.
- **SC-013**: The owner approves the header, footer, phone menu, every homepage section and the
  whole homepage, on phone and desktop, in both languages.
- **SC-014**: After a merge to the main line, packages for both server types are published, and the
  staging address serves the site over a valid secure connection.

## Assumptions

- The stack, versions and hosting are fixed by `docs/decisions.md` and the constitution; the plan
  maps these requirements onto them. Phases are built in the order of `docs/phases.md`, one pull
  request each, each started only after the previous one is merged.
- The mockup (`design/homepage-mockup.html`) sets the direction and style, not a pixel match;
  every visual choice is the owner's, from options.
- Phase 4 reads categories, collections and all homepage content from the content source. Phase 5
  moves categories and collections to the backend and removes them from the content source; the rest stays
  in the content source until feature 005.
- The Storage section's "Shoe cabinets" and "Bookcases" cards are not among the starting
  categories. They are categories created in the admin inside their rooms (data-model.md D6;
  shop structure A, 11 Dec 2026).
- An Egyptian mobile is 10 digits after +20, starting with 10, 11, 12 or 15; a leading 0, spaces
  and dashes are accepted.
- A mobile from another country is its country code and number, 8 to 15 digits in all, of a
  length its own country uses; it is checked by length only (Adel, 12 Dec 2026). If the countries'
  lengths cannot be loaded, the overall length alone decides.
- Booking days include Fridays: the showroom is open seven days a week, 11 am to 9 pm (Adel, 13 Dec
  2026).
- The WhatsApp number and the opening hours (every day, 11 am to 9 pm) are decided (Adel, 13 Dec
  2026); the domain, Instagram handle and showroom address are not, and come from configuration,
  with placeholders until then.
- Whether the header says "Bespoke", "Made to measure" or "Custom" is an open design item the owner
  settles in phase 3.
- Structure B (owner, 5 Dec 2026) is a starting proposal, not final. The owner confirms or changes
  the header words, the groups and rooms, and the two new homepage spots after seeing design
  samples: the header and its menus (for example how Furniture shows its rooms) in phase 3, the
  homepage in phase 4. Groups and rooms are admin data, so renaming, adding, removing or moving
  one needs no code change; a homepage section added or dropped after the samples is settled
  before that phase is approved. A category added in the admin must reach the navigation (FR-040).
- To start, tables and TV units are furniture, listed inside their rooms: coffee and side tables
  and TV units in Living, dining tables in Dining. Product types inside a category (sofas, TV
  units, plates) arrive with the catalogue (feature 002); whether they are sub-categories or
  filters is a data model decision then. Research (Baymard) advises few, well-filled categories
  for a catalogue of about 100 products.
- All mockup photos and placeholder reviews are placeholders and are replaced or removed before
  launch (feature 006). Every photo added is listed in `design/PHOTO-SOURCES.md`.
- Staging access (Adel, 5 Dec 2026): open with the link, Pinterest placeholder photos allowed; the
  "private placeholders only" restriction was removed from `design/PHOTO-SOURCES.md`.
- The newsletter becomes fully working (sign-ups saved, emails sent) in the first feature that
  adds email sending, currently feature 003 with its order-request emails. How sign-ups are
  stored is a data model decision for the owner at that time.
- Only the owner account exists in this feature; staff roles come with feature 005.
- Payment badges are display only; no payment is taken in this feature.

**Out of scope for this feature**: product, category and search pages (feature 002); cart,
checkout and delivery fees (feature 003); payments (feature 004); admin content
page, booking storage, staff roles and reviews module (feature 005, reviews with 002); customer
accounts and wishlist; emails and WhatsApp messages, including saving newsletter sign-ups and
sending newsletters (first feature that adds email); SEO sitemaps and structured data, analytics,
real photos, logo, domain and live payment keys (feature 006).
