# Feature Specification: Store Foundation

**Feature Branch**: `001-store-foundation`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "Store foundation (phase 1 in docs/tech-spec.md): monorepo with a Medusa backend (PostgreSQL, Redis) seeded for Egypt (EGP, 27 governorates, top-level categories, owner admin), and a Next.js storefront in English and Arabic (RTL) that reproduces the approved homepage in design/homepage-mockup.html exactly. Everything runs with one Docker Compose file, CI checks every PR, and images are built for ARM and x86 to deploy on Oracle Cloud."

## Clarifications

### Session 2026-12-05

- Q: Do Casamia's prices include Egypt's 14% VAT? → A: Yes. Prices are final and include 14%
  VAT, and the store records the 14% rate so orders and reports can show the VAT part.
  E-receipts stay outside the site.
- Q: Which language should a visitor see when they open the plain store address? → A: The
  browser's language (Arabic if it prefers Arabic, otherwise English), every time; no choice is
  remembered between visits.
- Q: How should Adel find out that staging is down or a nightly backup failed? → A: A free
  outside monitor checks the store every few minutes and expects a report from each nightly
  backup; it emails Adel when the store is down or a backup fails or is missing.
- Q: How is "matches the approved mockup" checked, now and later? → A: Adel approves the homepage
  side by side with the mockup once; screenshots of that approved version (English and Arabic,
  phone, laptop and large screen) become the reference, and every pull request fails on a
  visible difference until Adel approves a new reference.
- Q: Which word should the header menu use for custom-size pieces? → A: Adel left the wording to
  Claude and freed all text from the mockup: the menu says "Made to measure" (footer Help link
  "Made-to-measure orders"), and all homepage copy may be improved in both languages, with Adel
  approving it together with the homepage. Layout, photos, colours, type and motion stay as in
  the mockup.
- Q: Do the placeholder product names in "Picked for you" (Nile sofa, Zamalek lounge chair,
  Maadi bed, Heliopolis chair) conflict with the no-Cairo rule? → A: No. They are product names,
  not brand copy, and real products replace them later; keep them as they are.
- Q: The mockup's top bar shows only the sale line while the sale is on, but FR-003 said its
  lines rotate every 4.5 s. Which one? → A: As the mockup: the sale line alone while a sale
  runs; the four lines rotate every 4.5 s when no sale is on (one switch in the copy).
- Q: The mockup's grey for secondary text (#77716a) fails WCAG AA contrast on paper and paper2.
  Keep it or darken it? → A: Darken it to #6b655f (5.0:1 on paper, 4.6:1 on paper2); the
  constitution's token is amended to match.
- Q: Must the homepage copy the mockup exactly? → A: No (Adel, 2026-12-05): the mockup is the
  strong guide, and the build may improve on it where that is clearly better (for example
  accessibility, sharper photos, fonts). Every deliberate difference is listed for Adel's approval
  with the homepage (SC-001).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the Casamia homepage in English (Priority: P1)

A visitor opens the store on a phone or a computer and sees the Casamia homepage exactly as Adel
approved it: the top bar, header, hero slideshow, sale banner, rooms, storage, textiles and decor,
"Picked for you", made to measure, the showroom and the footer, with the same photos, colours,
type and quiet motion as `design/homepage-mockup.html`, and copy refined from the mockup's.

**Why this priority**: The brand is the product (Constitution IV). Every later page reuses this
page's sections, tokens and motion, so it sets the standard for everything after it.

**Independent Test**: Open the English homepage next to the mockup at phone, laptop and
large-screen widths and compare them section by section, including motion and the booking drawer.

**Acceptance Scenarios**:

1. **Given** a visitor on a laptop, **When** they open the English homepage, **Then** they see all
   eleven sections in the mockup's order, with the mockup's photos, colours and type and the
   approved copy.
2. **Given** the homepage is open, **When** about 8 seconds pass, **Then** the hero cross-fades to
   the next photo, its caption changes and the counter moves from 01 / 04 to 02 / 04.
3. **Given** the homepage is open, **When** the visitor scrolls past the hero, **Then** the header
   turns from transparent with white text to solid paper with ink text, and the WhatsApp button
   appears.
4. **Given** the visitor scrolls to the sale banner, **When** it comes into view, **Then** its frame
   expands from an inset to the full width, its lines rise in, and its three photos change about
   every 6.5 seconds with a slow zoom.
5. **Given** the visitor's device asks for reduced motion, **When** they open the homepage,
   **Then** no slideshow, zoom or parallax runs and every section is fully visible.
6. **Given** the homepage is open, **When** the visitor chooses "Book a free consultation",
   **Then** the booking drawer opens with the mockup's questions; **When** they press Escape or
   Close, **Then** it closes and focus returns to the link they used.
7. **Given** a phone 390 px wide, **When** the visitor opens the homepage, **Then** it matches the
   mockup's mobile layout, with "Menu" and "Bag (0)" in the header.

---

### User Story 2 - See the homepage in Arabic, right to left (Priority: P2)

A visitor who prefers Arabic sees the same homepage fully in Arabic, mirrored right to left, with
Arabic type and Egyptian price formatting, and can switch between the two languages at any time.

**Why this priority**: Casamia serves Arabic and English equally from day one (Constitution III).
It builds on Story 1's page, so it comes second.

**Independent Test**: Open the Arabic homepage next to the English one and check that all text is
Arabic, the layout is mirrored, and switching language keeps the visitor on the same page.

**Acceptance Scenarios**:

1. **Given** a visitor on the English homepage, **When** they choose "العربية", **Then** the same
   homepage opens at the Arabic address with all text in Arabic and the layout mirrored.
2. **Given** the Arabic homepage, **When** the visitor reads a price, **Then** it shows as
   "48,000 ج.م" with Western digits, and the wordmark still reads CASAMIA.
3. **Given** the Arabic homepage, **When** the visitor opens the booking drawer, **Then** it slides
   in from the left and every question, button and message is in Arabic.
4. **Given** a visitor whose browser prefers Arabic, **When** they open the store's root address,
   **Then** they land on the Arabic homepage; any other preference lands on English.
5. **Given** the Arabic homepage, **When** the visitor chooses "English", **Then** the English
   homepage opens.

---

### User Story 3 - The owner opens an admin already set up for Egypt (Priority: P2)

Adel, as the owner, signs in to the store admin and finds the store ready for Egypt: EGP as the
only currency, one Egypt region with prices including VAT, the 27 governorates as delivery zones
and the seven top-level categories, each named in English and Arabic. Nothing has to be set up by
hand.

**Why this priority**: The catalogue phase starts by adding products, which needs the store,
currency, categories and zones in place.

**Independent Test**: Start the store from an empty database, sign in as the owner and check the
currency, region, zones and categories.

**Acceptance Scenarios**:

1. **Given** a freshly started store, **When** the owner signs in with the email and password from
   the deployment settings, **Then** the admin opens.
2. **Given** the owner is signed in, **When** they look at the store settings, **Then** EGP is the
   only currency and Egypt is the only region, with prices including VAT at 14%.
3. **Given** the owner is signed in, **When** they look at delivery zones, **Then** they see the 27
   governorates, each with an English and an Arabic name, and none has a fee yet.
4. **Given** the owner is signed in, **When** they look at categories, **Then** they see Living,
   Bedroom, Dining, Outdoor, Storage, Textiles and Decor, each with an Arabic name.
5. **Given** the setup has already run and the owner changed their password, **When** the setup
   runs again, **Then** nothing is duplicated and the password is unchanged.

---

### User Story 4 - Run the whole store with one command (Priority: P2)

Adel, as the engineer, starts the whole store (storefront, backend, worker, database, cache,
reverse proxy and backups) on any machine that runs containers, from one service file and one
settings file, and can stop and restart it without losing data.

**Why this priority**: Constitution VI requires one portable setup that one engineer can run, move
and understand. Every later phase is developed and deployed this way.

**Independent Test**: On a clean machine that runs containers, copy the repository, fill in the
settings file from the example, run the one start command and open the homepage and the admin.

**Acceptance Scenarios**:

1. **Given** a clean machine that runs containers and a filled-in settings file, **When** Adel runs
   the start command, **Then** every service starts, the Egypt setup runs, and the homepage and
   admin open.
2. **Given** the store is running, **When** the machine restarts, **Then** every service comes back
   without manual steps and all data is still there.
3. **Given** the example settings file, **When** Adel reads it, **Then** every setting is listed
   with a one-line description, and no real secret is anywhere in the repository.
4. **Given** one ARM machine and one x86 machine, **When** Adel runs the same start command on
   each, **Then** the store runs on both.

---

### User Story 5 - Every change is checked and built for ARM and x86 (Priority: P3)

Every pull request is checked automatically before it can be merged, and every merge produces
ready-to-run images for both ARM and x86 servers, so a server only has to pull and restart.

**Why this priority**: It protects quality for every later phase (Constitution workflow rules), but
the store can be run and reviewed locally before it exists.

**Independent Test**: Open a pull request with a deliberate type error and see it blocked; fix it,
merge, and see images for both architectures published.

**Acceptance Scenarios**:

1. **Given** a pull request, **When** it is opened or updated, **Then** checks run for install,
   lint, type check, tests, a production build of both apps and the homepage screenshot
   comparison, and the results show on the pull request.
2. **Given** any check fails, **When** someone tries to merge, **Then** merging is blocked.
3. **Given** a pull request is merged into main, **When** the build finishes, **Then** storefront
   and backend images for ARM and x86 are published, tagged with the commit.
4. **Given** a server running the store, **When** it pulls the newest images and restarts, **Then**
   it runs the merged change without building anything itself.
5. **Given** Adel has approved the homepage, **When** a pull request visibly changes it (for
   example a colour or a spacing), **Then** the screenshot check fails and shows the difference;
   **When** Adel approves the new look, **Then** it becomes the new reference and the check passes.

---

### User Story 6 - Staging on Oracle Cloud, backed up and easy to move (Priority: P3)

The store runs on the Oracle Cloud server, is backed up every night to external storage, and can
be moved to another server in under an hour by following the runbook.

**Why this priority**: Each phase ends with something Adel can open and click (tech spec, build
phases), and the backup and move plan protect the store from the free tier's risks.

**Independent Test**: Follow the runbook to deploy to the Oracle server, wait one night, check the
backup, then restore it onto a second, empty server and time the move.

**Acceptance Scenarios**:

1. **Given** the Oracle server is prepared, **When** Adel follows the deploy runbook, **Then** the
   store opens over HTTPS at its temporary address, and the admin at its own temporary address.
2. **Given** someone opens the staging storefront, **When** they have not given the shared
   password, **Then** they see no page and no photo; **When** they give it, **Then** the homepage
   opens.
3. **Given** the store ran overnight, **When** Adel checks external storage, **Then** last night's
   database backup is there, and backups older than 30 days are gone.
4. **Given** a new, empty server and the latest backup, **When** Adel follows the move runbook,
   **Then** the store runs there with all its data in under one hour.
5. **Given** a search engine visits the staging store, **When** it reads any page, **Then** it is
   told not to index it.
6. **Given** the store is running, **When** the storefront stops answering or a nightly backup
   does not report, **Then** Adel gets an email (within 15 minutes for the storefront), and
   another when the store is back.

---

### Edge Cases

- A photo fails to load: the paper2 card background (as in the mockup) shows in its place, the layout keeps its shape and
  the photo's description is available to screen readers.
- Scripts load slowly or not at all: all content is still visible (reveal animations never leave
  text hidden), and the hero shows its first photo.
- Very narrow (320 px) and very wide (above 2560 px) screens: nothing overflows sideways; content
  stays capped at 1800 px.
- A visitor opens an address in an unsupported language (for example `/fr`): they get the
  "not found" page in their browser's language (Arabic if it prefers Arabic, otherwise English)
  with a link to both homepages.
- A visitor with an Arabic browser switched to English on an earlier visit, then opens the root
  address again: they land on Arabic, because no choice is remembered. Addresses under `/en/` or
  `/ar/` always open in that language.
- A visitor chooses a link to a page that is not built yet: they get the "coming soon" page in
  their current language, with the same header and footer.
- A page has no hero photo (coming soon, not found): the header is solid paper with ink text from
  the start and the WhatsApp button shows at once.
- The booking drawer is sent with a missing name or an invalid mobile number: an inline message
  appears on that field and focus moves to it; nothing else is lost.
- A mobile number is typed with a leading 0 (010…) or without it (10…): both are accepted.
- The backend is down: the homepage still loads, because it does not depend on store data in this
  feature.
- The Egypt setup runs a second time: nothing is duplicated and no changed setting is overwritten.
- A nightly backup fails or never runs: Adel gets an email from the outside monitor; the previous
  backups are kept.
- The whole server goes away (crash, or Oracle reclaims it): the outside monitor still emails
  Adel, because it does not run on that server.
- The server reboots or a service crashes: the service restarts by itself.
- A wrong staging password is given: the password prompt shows again and nothing of the store is
  revealed.
- The newsletter field gets an invalid email: an inline message appears and no thank-you line is
  shown.

## Requirements *(mandatory)*

### Functional Requirements

**Homepage**

- **FR-001**: The storefront MUST have a homepage that reproduces `design/homepage-mockup.html`
  section by section, in the order recorded in `docs/homepage-design.md`: top bar, header, hero,
  sale banner, rooms, storage, textiles & decor, "Picked for you", made to measure with the
  designer spread, the showroom, and the footer, plus the floating WhatsApp button and the booking
  drawer.
- **FR-002**: Each section MUST match the mockup's placeholder photos and their cropping, colours,
  type, spacing and proportions at phone (up to 1000 px), desktop and large (1800 px and up)
  widths, with content capped at 1800 px and larger type above 1800 px. Copy follows FR-038.
- **FR-003**: Motion MUST match the mockup: while a sale runs, the top bar shows only the sale
  line, as the mockup does; with no sale, its four lines fade one into the next about every
  4.5 s; the hero cross-fades about every 8 s with a changing caption, a 01 / 04 counter and
  progress bars that jump to a slide when chosen; the sale banner changes its three photos about
  every 6.5 s with a slow zoom, expands from an inset to the full width as it scrolls into view,
  and its lines rise in; the header turns from transparent to solid paper after the hero; the
  WhatsApp button appears after the hero; sections and cards fade in gently on scroll; photos zoom
  gently on hover; large photos have a soft parallax.
- **FR-004**: When the visitor's device asks for reduced motion, the homepage MUST NOT auto-advance
  slideshows or run zoom, parallax or reveal animations, and all content MUST be visible.
- **FR-005**: The hero MUST load only its first photo before the page is shown; the rest load
  afterwards. Every photo MUST be delivered in a modern compressed format at a size that fits the
  visitor's screen.
- **FR-006**: Navigation MUST use words, as in the mockup: Rooms, Storage, Textiles & Decor,
  Made to measure, Showroom, Sale, then the language switch, Search, Account and Bag (0). On
  phones the header shows "Menu" and "Bag (0)"; "Menu" opens a full-screen panel with the same
  links in the page's own type and colours. The mockup does not draw this panel, so Adel approves
  it.
- **FR-007**: Links to pages that are not built yet (rooms, categories, sale, search, account, bag,
  product cards, help pages, privacy, terms) MUST open a quiet "coming soon" page in the same
  design and language, never an error page.
- **FR-008**: Homepage content in this feature MUST use the mockup's placeholders (photos, room
  piece counts, "Picked for you" products and prices, sale dates) with the approved copy, all held
  in the storefront's English and Arabic copy. It is not yet edited in the admin or read from the
  catalogue.
- **FR-009**: The WhatsApp number, Instagram link, showroom address and opening hours MUST each be
  a single setting, shown everywhere they appear, with placeholders until Adel decides them.
- **FR-010**: The booking drawer MUST open from the inline-end side on any "Book a free
  consultation" link and ask the mockup's questions, worded per FR-038: where to meet (showroom,
  home or video call, each with its photo), what is planned (one piece, a room or a whole home), a
  day from the next 12 days starting tomorrow, Fridays included (always 12 choices; Adel,
  2026-12-05, differs from the mockup, which skipped Fridays), a time (11:00, 13:00, 15:00,
  17:00 or 19:00), full name, mobile (+20), optional email and an optional note.
- **FR-011**: The drawer MUST require a full name and a valid Egyptian mobile number, show an
  inline message on a missing or invalid field and move focus to it. It MUST close on Close, on
  Escape and on a click outside it, keep keyboard focus inside it while open, and return focus to
  the link that opened it.
- **FR-012**: When the visitor sends the booking drawer with valid details, it MUST show the
  mockup's thank-you state summarising the place, day, time and mobile number. The newsletter field
  MUST check that the email is valid and then show a short thank-you line in its place. In this
  feature neither form saves or sends anything, exactly as in the mockup; saving booking requests
  and newsletter emails comes with those features.
- **FR-013**: The homepage MUST work with a keyboard alone, show a visible focus outline, and give
  every meaningful photo a text description in both languages.

**Languages**

- **FR-014**: Every customer-facing page MUST exist at an English address under `/en/` and an
  Arabic address under `/ar/`. Arabic pages MUST read right to left with the layout mirrored,
  including the hero caption and counter, the drawer's side and the slideshow controls.
- **FR-015**: All visible text, photo descriptions and form messages MUST exist in both languages.
  On Arabic pages the only Latin text is the CASAMIA wordmark, the payment brand names (Visa,
  Mastercard, meeza, Apple Pay, valU) and the language switch "English", which names each
  language in its own script, as the English page does with "العربية".
- **FR-016**: Arabic text MUST use the approved design's Arabic typeface (IBM Plex Sans Arabic).
- **FR-017**: Prices MUST read "EGP 48,000" in English and "48,000 ج.م" in Arabic; numbers use
  Western digits in both languages.
- **FR-018**: The language switch MUST open the same page in the other language. The root address
  MUST send a visitor to Arabic when their browser prefers Arabic, and to English otherwise, on
  every visit; the store MUST NOT remember a language choice between visits.
- **FR-019**: Each page MUST declare its language and direction and point search engines to its
  other-language version.
- **FR-020**: Brand copy MUST NOT mention Cairo, in either language.

**Store setup**

- **FR-021**: The commerce backend MUST run with its own database and its cache and job queue.
  The storefront and the admin MUST reach store data only through the backend's store and admin
  interfaces.
- **FR-022**: A repeatable setup step MUST create: the Casamia store; EGP as the only currency;
  one region, Egypt, with prices entered and shown including VAT and a recorded VAT rate of 14%,
  so orders and reports can show the VAT part of a price; English and Arabic as the
  store's languages; the 27 governorates as delivery zones, each with an English and an Arabic
  name and no fee yet (Cairo, Giza, Alexandria, Qalyubia, Sharqia, Dakahlia, Gharbia, Monufia,
  Beheira, Kafr El Sheikh, Damietta, Port Said, Ismailia, Suez, North Sinai, South Sinai, Red Sea,
  Faiyum, Beni Suef, Minya, Asyut, Sohag, Qena, Luxor, Aswan, New Valley, Matrouh); seven top-level
  categories (Living, Bedroom, Dining, Outdoor, Storage, Textiles, Decor), each with an English and
  an Arabic name and a web-address name; and one owner admin account.
- **FR-023**: The owner's email and first password MUST come from the deployment settings, never
  from the repository. Running the setup again MUST NOT duplicate anything or reset a changed
  password or setting.

**Running, checking and deploying**

- **FR-024**: One service file and one settings file MUST describe and start the whole store:
  reverse proxy with automatic HTTPS, storefront, backend server, backend worker, database, cache
  and job queue, and the nightly backup job.
- **FR-025**: An example settings file MUST list every setting with a one-line description. Real
  settings files MUST never be committed.
- **FR-026**: Every service MUST report whether it is healthy and restart by itself after a crash
  or a reboot. Database data MUST survive restarts.
- **FR-027**: The storefront MUST keep serving the homepage when the backend is down.
- **FR-028**: Images of the storefront and the backend MUST be built for both ARM64 and x86-64, so
  the same release runs on the Oracle ARM server and on common x86 hosts.
- **FR-029**: Every pull request MUST run automatic checks: install, lint, type check, tests, a
  production build of both apps and the homepage screenshot comparison (FR-037). A failing check
  MUST block merging into main.
- **FR-030**: Every merge into main MUST build both images for both architectures and publish them
  to the project's container registry, tagged with the commit. Servers only pull published images
  and never build.
- **FR-031**: Every dependency MUST be pinned to an exact version.
- **FR-032**: Every night the database MUST be backed up to external object storage, with
  30 days kept. Each backup MUST report to an outside monitor when it finishes, and Adel MUST get
  an email when a backup fails or does not report by its expected time.
- **FR-033**: A runbook in the repository MUST cover the first start, updating to a new release,
  restoring a backup, and moving to a new server in under an hour.
- **FR-034**: Staging MUST tell search engines not to index any page.
- **FR-035**: In this feature the store MUST be deployed to the Oracle Cloud server on a temporary
  address made from the server's IP (for example `<ip>.sslip.io`), served over HTTPS, with the
  admin and backend on their own temporary sub-addresses. The storefront MUST ask for one shared
  password before showing any page, so the placeholder photos are never public; the admin keeps
  its own sign-in. Moving to the real domain later MUST only need a settings change and a DNS
  record.
- **FR-036**: A free outside monitor, independent of the server, MUST check every 5 minutes that
  the staging storefront and admin answer, email Adel no later than 15 minutes after either stops
  answering (an alert after a short re-check is fine), and email again when it is back.
- **FR-037**: Once Adel approves the homepage against the mockup, screenshots of the approved
  English and Arabic homepage at 390 px, 1440 px and 2560 px MUST become the reference. Every pull
  request MUST compare the homepage with them, with motion paused on each slideshow's first photo,
  and fail on any visible difference until Adel approves a new reference.
- **FR-038**: Homepage copy in both languages MAY be improved beyond the mockup's wording. It MUST
  keep the page's structure (head-row titles and links, short captions, the hero and sale lines),
  stay short and quiet per the taste rules, never mention Cairo, and say only what is true under
  the confirmed rules (for example, a payment promise must hold for both furniture requests and
  ready-to-ship items). Adel approves the copy together with the homepage (SC-001).

### Key Entities *(include if feature involves data)*

- **Store**: Casamia's single store; holds the default currency (EGP), the languages (English,
  Arabic) and whether prices include VAT (yes).
- **Region**: Egypt, the only region; uses EGP; prices include VAT; VAT rate 14%.
- **Delivery zone**: one per governorate (27); English name, Arabic name, and a fee left empty until
  the delivery fee rule is decided.
- **Category**: a top-level category (7 at first); English name, Arabic name, web-address name.
  Subcategories come with the catalogue.
- **Owner admin**: the one admin account in this feature; email and password from the deployment
  settings. Sales and workshop roles come with the back office.
- **Homepage copy**: every homepage string and photo description, in English and Arabic.
- **Backup**: one nightly copy of the database in external storage, with its date; kept 30 days.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Compared side by side with the mockup at 390 px, 1440 px and 2560 px widths, the
  English homepage shows all 11 sections in the same order, Adel finds no difference in layout,
  colours, type or motion, and approves the page with its refined copy.
- **SC-002**: The Arabic homepage shows 100% of its text in Arabic (apart from the wordmark,
  payment brand names and the "English" language switch), is mirrored right to left, and Adel
  approves it.
- **SC-003**: The homepage's main content appears in under 2.5 seconds on a mid-range phone over a
  4G connection, in both languages.
- **SC-004**: An automated accessibility check of both homepages finds zero serious or critical
  issues, and a keyboard-only user can open, fill in, send and close the booking drawer.
- **SC-005**: With reduced motion turned on, no slideshow, zoom or parallax runs anywhere on the
  homepage.
- **SC-006**: Brand copy in both languages contains zero mentions of Cairo.
- **SC-007**: On a clean machine that runs containers, with a filled-in settings file, one command
  brings the whole store up with the Egypt setup done in under 15 minutes.
- **SC-008**: On first sign-in, the owner sees EGP, Egypt, 27 delivery zones and 7 categories in
  both languages without setting anything up by hand.
- **SC-009**: Every pull request shows its check results in under 15 minutes, and a pull request
  with a failing check cannot be merged.
- **SC-010**: Every merge into main publishes images for both ARM and x86 in under 30 minutes.
- **SC-011**: For 7 nights in a row, a backup appears in external storage; restoring the latest
  backup onto a new server and bringing the store up there takes under one hour.
- **SC-012**: When the store is stopped on purpose, Adel gets a "down" email within 15 minutes;
  when one nightly backup is skipped on purpose, Adel gets an email the same morning.
- **SC-013**: After the reference is approved, a pull request that visibly changes the homepage
  fails the screenshot check every time, and an unchanged homepage passes it every time (no false
  failures over 10 consecutive runs).

## Assumptions

- The stack is fixed by the constitution and `docs/decisions.md`: a pnpm monorepo with a Next.js
  (App Router) storefront and a Medusa v2 backend, PostgreSQL 16, Redis 7, Tailwind CSS 4,
  Docker Compose, GitHub Actions, GitHub Container Registry, Oracle Cloud Always Free (Ampere A1)
  and Cloudflare R2. This spec names them only here.
- Homepage content stays fixed in the storefront's copy in this feature. Editing it in the admin
  comes with the back office (phase 5), and real products with the catalogue (phase 2).
- The mockup's photos are placeholders. They are used only on staging and replaced by Casamia's
  own photoshoot before launch.
- Claude writes the homepage copy in both languages, starting from the mockup's and improving it,
  and Adel reviews it with the homepage; final Arabic polish happens in launch prep.
- Arabic headings use IBM Plex Sans Arabic (light), because the English heading typeface has no
  Arabic letters.
- The wordmark stays "CASAMIA" in both languages until the logo is designed.
- Numbers use Western digits in both languages, matching the price format in the constitution.
- Delivery zones carry no fees until the delivery fee rule is decided (cart and order requests,
  phase 3).
- Only the owner admin exists in this feature; sales and workshop roles come with the back office.
- The hero changes every 8 seconds, as in the mockup's own code and the brief.
- The mobile "Menu" panel is not in the mockup; it follows the page's grammar and Adel approves it.
- The WhatsApp number, Instagram handle, showroom address and opening hours are not decided yet;
  placeholders are used.
- Deploying a new release is a manual pull and restart on the server; automatic deploys can come
  later.
- Staging uses a temporary address made from the server's IP until the domain is chosen (Adel,
  2026-12-05); the storefront is behind one shared password, which Adel keeps in the settings file.
- The booking drawer and newsletter form behave like the mockup and save nothing (Adel,
  2026-12-05). The newsletter's short thank-you line is the one addition, because the mockup's
  button does nothing visible.
- The outside monitor is a free service; it receives only "up/down" and "backup finished" signals,
  never store data, and emails Adel's own address.
- Dependencies outside the code: Adel creates the Oracle Cloud instance, the Cloudflare R2 bucket
  and keys, the free monitor account, and turns on required checks for the main branch on GitHub.

**Out of scope for this feature**: product, category, cart and checkout pages; real product
data; payments; delivery fees; saving consultation bookings and newsletter emails; the admin
content page; staff roles; transactional email and WhatsApp messages; sitemaps and product
structured data; analytics and the cookie notice; the domain and the public launch; the real
photoshoot; the logo.
