# Casamia homepage design

The approved homepage is `design/homepage-mockup.html` (photos in `design/img/`), also online at
https://claude.ai/artifact/MVJJxLhGcDjmwzdQebnX27. Adel approved it on 4–5 Dec 2026 ("very very
very good"). The storefront follows its direction and style; it is a guide, not a pixel-perfect
spec (Adel, 5 Dec 2026). Adel decides every visual choice during the build: show him options and
wait for his pick. This file records what the mockup contains and the taste rules behind it.

The built storefront shell (top bar, header, desktop menu, phone menu, footer) was approved by
Adel on 6 Dec 2026, at phone and desktop widths in English and Arabic (task T091, spec SC-013),
from the review page https://claude.ai/artifact/DmuLNyaGKBv8koiSmJeLKS.

Homepage part 1 (hero, sale banner, Rooms, mattresses banner, Storage, For the table, Textiles &
Decor, Picked for you) was approved by Adel on 11 Dec 2026, at phone and desktop widths in English
and Arabic, with shop structure A (task T118), from the review page
https://claude.ai/artifact/NgZKrUyccCaSZYc5ZP9DNp. Its test pictures and new Arabic text were
approved the same day (T115, T116).

Homepage part 2's test pictures (Made to measure, Designer, Showroom, Reviews and the open booking
drawer, at 375 and 1440 px in English and Arabic: 20 pictures) were approved by Adel on 12 Dec
2026, from the review page https://claude.ai/artifact/LHgBPijZvqVxhfo24uF6pE#page-newpictures.
The same day he approved the updated English Picked for you picture at 375 px, whose bottom edge
now shows the Made to measure section that follows it
(https://claude.ai/artifact/LHgBPijZvqVxhfo24uF6pE#page-picture).

The whole homepage (parts 1 and 2 with the shell) was approved by Adel on 12 Dec 2026, on the
desktop and on his phone in English and Arabic, from the running review site (task T167, spec
SC-013). Any wording change in either language can come later; one is already known: the
designer section's Arabic says both مصممتنا (photo text) and مصممنا (paragraph, showroom line),
kept as it is for now (T136).

## Taste rules (from Adel's feedback)

- Quiet luxury, "very very elegant", airy: lots of white space, little text, large photos.
- Must NOT look "AI generated" or templated. Rejected: icon trust strips, list-style sections,
  a small label + giant title on every section, Playfair Display, 3D-render photos, giant hero
  headlines, split-text/photo blocks with rule lines, paragraphs of "about us" copy.
- New sections reuse the page's own grammar: a head row (serif title left, small underlined link
  right) + a photo grid + short captions under each photo. Never lists, rules or text blocks.
- Real photos only (no drawings, no renders). Mockup photos are Unsplash/Pinterest placeholders,
  replaced by Casamia's own photoshoot before launch.
- Never mention Cairo in brand copy.
- Adel views on a ~2560 px screen: content capped at 1800 px, larger type above 1800 px.

## Tokens

| Token | Value |
|---|---|
| paper (background) | `#f3efe9` |
| paper2 (alt background) | `#ebe6de` |
| tile (the solid background every piece stands on) | `#e9e1d5` |
| ink (text) | `#1d1b18` |
| mute (secondary text) | `#716b64` |
| line (hairlines) | `#d9d2c7` |
| gutter | 48 px desktop, 18 px mobile |
| ease | `cubic-bezier(.22,.61,.36,1)` |
| breakpoints | mobile ≤ 1000 px; large ≥ 1800 px |

mute was `#77716a` in the mockup. Adel chose `#716b64` on 5 Dec 2026 so small grey text meets
WCAG AA on paper (4.6:1; was 4.2:1). On paper2 it is 4.2:1, so small text on paper2 sections
(e.g. Picked for you, phase 4) needs ink or a larger size.

Type: **Cormorant Garamond** (light 300 for headings, italic 300 accents; 400/500), **Hanken
Grotesk** (300/400/500) for text and UI, **IBM Plex Sans Arabic** (300/400) for Arabic. Body
around 15–17 px. Logo is the wordmark "CASAMIA" in Cormorant, wide letter-spacing (.42em).
Text links are underlined with a 1 px bottom border (`.u`). Navigation is words, not icons
(Search, Account, Bag (0)).

## Motion

- Quiet everywhere: slow fades (1–2 s), gentle zoom on image hover (scale 1.03 over 1.6 s), soft
  parallax. A dramatic curtain/wipe version was rejected.
- Hero: one full-screen photo slideshow, cross-fade (about every 8 s in the brief; the mockup
  uses 6.5 s), small caption bottom-left and 01/04 counter.
- Sale banner is the ONE livelier place: cinematic 3-photo slideshow with slow zoom/pan, the
  frame expands from inset to full-bleed on scroll, text lines rise in, counter + progress bars.
- Announcement bar lines fade one into the next.
- Header: transparent white text over the hero, turns solid paper with ink text on scroll.
- The hero and sale slideshows each have a small pause button after their bars (Adel, 11 Dec
  2026, option B; WCAG 2.2.2): two short bars, a play triangle once paused. Paused, the photo,
  its bar, zoom and pan hold still; played again, it goes on from where it stopped. A hidden tab
  holds it the same way.
- Everything respects `prefers-reduced-motion` (no slideshow/zoom/parallax, and no pause button).

## Sections, in order

1. **Top bar** (36 px, hairline under it): sale line "The Winter Sale: up to 20% off · Shop the
   sale", then rotating lines: "Delivered and installed anywhere in Egypt", "Made to order in our
   own workshop", "Bring it home today, pay in installments". (Adel, 15 Dec 2026: the mockup's
   "Pay in installments with valU" became general, and "No payment until we review your order"
   was removed when checkout followed Ariika.)
2. **Header**: left nav Rooms, Storage, Textiles & Decor, Bespoke, Showroom, Sale; centre logo
   CASAMIA; right العربية, Search, Account, Bag (0). Mobile: "Menu" and "Bag (0)". The build
   starts from new words instead (see "Shop structure" below).
3. **Hero**: full-screen slideshow (photos v5-living, v4-hero1, v4-hero2, v4-hero-bed), caption
   "The living room, in linen and oak", two-line serif line "Made by hand, / for the way you
   live.", counter 01/04. No intro section after it (Adel chose to go straight to rooms).
4. **Sale banner** (cinematic, see Motion): label "The Winter Sale", "Up to 20% off selected
   pieces.", "Shop the sale", "Until 31 January", photos sh-main, sale-2, sale-3. The end date
   is optional (Adel, 5 Dec 2026): when set and that day has ended (Egypt time), the banner and
   the top bar's sale line disappear; with no date, no date text shows.
5. **Rooms**: head "Rooms" + "All furniture"; 4 photo cards Living (38 pieces), Bedroom (24),
   Dining (19), Outdoor (12).
6. **Storage**: head "Storage" + "Shop all"; 2 large cards Shoe cabinets ("Oak, walnut,
   lacquer"), Bookcases ("Freestanding and built-in", walnut bookcase photo pk-3).
7. **Textiles & Decor**: head + "Shop all"; 2 large cards Textiles ("Cushions, throws, bed
   linen"), Decor ("Mirrors, vases, lighting").
8. **Picked for you** (paper2 background): head + "View all"; 4 product cards with name,
   material line, price: Nile sofa (Washed linen, oak, EGP 48,000), Zamalek lounge chair (Bouclé,
   EGP 24,500), Maadi bed (Upholstered, oak frame, EGP 42,000), Heliopolis chair (Solid oak, linen
   seat, EGP 6,800). Product names are placeholders.
9. **Made to measure**: full-width workshop photo with only "Made to measure, designed with you."
   (no label, no link; Adel didn't want a "Bespoke" section). Then the designer spread: big
   designer photo, italic quote "We begin with how you live, then draw a piece that belongs only
   to your home." — Head of Design, Casamia; text that every bespoke piece starts with a
   consultation and "it is 100% free" (meet at the showroom, at home or by video; choose size,
   wood and fabric together; the workshop makes it); outlined button "Book a free consultation".
10. **The showroom**: centred title "The showroom" + "Every piece, in person. Sit on it, touch the
    fabrics, and choose with our designer."; one 16:9 editorial photo (so-editorial; 1:1 on
    mobile); info row Address | Opening hours (placeholder "Your showroom address"; "Seven days a
    week, 11 am to 9 pm", Adel, 13 Dec 2026).
11. **Footer** (ivory): newsletter + Subscribe (in feature 001 it checks the email and says
    thank you but saves nothing; it works fully with the first feature that sends email);
    columns Shop (Living, Bedroom, Dining, Outdoor, Storage, Textiles & Decor; in the build each
    group of the admin's categories has its own column, then More, as in the section on the
    header and footer below), Help (Delivery, Payment, Cancellation policy, Made-to-measure orders, Care; Adel, 15 Dec 2026),
    Contact (WhatsApp, Instagram, Showroom, العربية); huge "CASAMIA" wordmark; bottom row
    "© 2026 Casamia", payment badges (Visa, Mastercard, Apple Pay, valU, souhoola, seven, as
    logos; small monochrome outlined; meeza switched off, Adel, 15 Dec 2026), "Privacy · Terms".

No floating WhatsApp button (Adel, 13 Dec 2026: its logo is not premium); WhatsApp is a word in
the footer's Contact column.

**New (5 Dec 2026): customer reviews section.** Not in the mockup yet. Placement (Adel, 5 Dec 2026):
just before the footer, after the showroom. Look to be chosen from options during phase 5, following the taste rules (quiet, no
star-heavy widgets).

**New (5 Dec 2026): shop structure, a starting proposal.** Not in the mockup yet. Casamia also
sells mattresses, tableware, tables and TV units. Adel chose structure B ("own lines", like
Ariika) to start; he confirms or changes it after seeing design samples (header and menus in
phase 3, homepage in phase 4). Details in `docs/decisions.md`.

- Header words: Furniture, Mattresses, Tableware, Textiles, Decor, Made to measure, Showroom,
  Sale. The group words come from the admin's categories. How the menus open was picked from
  samples (see "Header, menus, phone menu and footer" below).
- Furniture is shopped by room (Living, Bedroom, Dining, Entrance, Outdoor; Entrance replaced
  Storage on 11 Dec 2026); tables, TV units and storage pieces sit inside the rooms.
- **Mattresses banner**: one large photo, one short line and a link to Mattresses, like the
  made-to-measure banner. Proposed place: after Rooms.
- **For the table**: head row + tableware photo cards with short captions, the same grammar as
  Storage. Proposed place: after Storage.
- Card captions say what a category holds (e.g. "Sofas, armchairs, TV units"), so the homepage
  shows the full range.

## Header, menus, phone menu and footer (Adel, 5 Dec 2026, from design samples)

Samples: https://claude.ai/artifact/Dg2np486pN9uLS9SktwBR1 (header, menu, phone menu and footer
options, in the mockup's look). Adel picked:

- **Header A**: the CASAMIA wordmark centred on top (Search and العربية left of it, Account and
  Bag (0) right), the shop words in one centred row below. It fits 3 to 8 group words at every
  desktop width. Transparent over the hero, solid paper on scroll, as before.
- **"Made to measure"** is the header word (not "Bespoke" or "Custom"). Header words: Furniture,
  Mattresses, Tableware, Textiles, Decor (from the admin's categories), then Made to measure,
  Showroom, Sale.
- **Desktop menu: pieces on one solid colour (A, Adel, 16 Dec 2026, after his review;
  https://claude.ai/artifact/9t6Fx5RFGyQtMF9wEHeZNn)**. It replaced menu B, one room photo per card,
  whose photos had different light and colours side by side and left half the panel empty for the
  groups with three. Pointing at a group that has rooms (Furniture) opens a full-width panel in the
  shop's warm tone (`tile`): one whole piece for each room, its name in the serif and a short caption
  under it, in the middle of the window, and "All Furniture" in the middle below. A group without
  rooms opens no panel. The piece is the first one of that room in the owner's Shop order, so it
  needs no photos of its own. A room without a piece keeps its place; with no pieces at all (the
  backend is down) the panel shows the names alone.
- **Phone menu B**: full screen. The first screen lists the groups (serif), then Made to
  measure, Showroom, Sale, and العربية, Search, Account at the bottom. Tapping a group with rooms
  slides in a second screen of its rooms with "← Back" and "All Furniture": two tiles to a row, each
  with the same whole piece on the same solid colour as the desktop menu, the name in the serif
  below (Adel, 16 Dec 2026, https://claude.ai/artifact/9t6Fx5RFGyQtMF9wEHeZNn#phone; it was room
  photos). Names in
  links stay as the admin writes them (Adel, 11 Dec 2026).
- **Footer B**: Newsletter; one column per group that has sub-categories (Furniture, Tableware,
  Textiles, Decor); a More column with the other groups (Mattresses), Made to measure and Sale
  (shop structure A, 11 Dec 2026; it was "Shop"); Help; Contact; the wordmark; © year, payment
  badges, Privacy · Terms. On laptops from 1001 to 1439 px the newsletter sits on top and the
  link columns in rows of 4; from 1440 px it sits beside them, at most 7 columns to a row, with
  any more on a second row under the links (Adel, 11 Dec 2026, option B).

## Homepage part 1 (Adel, 6 Dec 2026, from design samples)

Samples: https://claude.ai/artifact/6XYFzkGMUUpUQG48h7XdDu (task T092). Adel picked:

- **From Rooms to Picked for you: room photos, then whole pieces (version B, Adel, 16 Dec 2026,
  after he found the homepage poor; https://claude.ai/artifact/4kRiCPfyJb5iYRxiNzX5Fp)**. It
  replaced the picks of 6 and 11 Dec 2026 for these sections (the Rooms grid in balanced rows, the
  large Storage and Textiles & Decor cards, the For the table mosaic, Picked for you with room
  photos), whose mixed photos and repeated grids looked poor.
  - **Rooms**: the head row ("All Furniture"), then one tall photo for each room in a single row
    that slides sideways and runs off the window's end, so any number of rooms fits and no place
    stays empty. The name in the serif and the caption under each; the piece count only above
    zero. Phones swipe; computers also get an arrow at each end of the row, when some room is out
    of sight (Adel, 18 Dec 2026, option A of
    https://claude.ai/artifact/VDBXiqtSPcxeUyt2b93qE8): a frosted circle like the product photo's
    arrows, halfway up the photos, that slides in while the mouse is on the row, grows a little
    under it, and is gone at its own end of the row. "Previous" and "Next" are their names for
    screen readers.
  - **Mattresses banner**: full width, right after Rooms: one photo, "Mattresses, for every kind
    of sleep." and "Shop Mattresses" (the name as the admin writes it; the photo cropped at its
    centre: Adel, 11 Dec 2026).
  - **For every corner of the home**: one band in the shop's solid tone (`tile`). Every category the
    admin places under Storage, For the table or Textiles & Decor (data-model D3) stands as one
    whole piece, its first in the Shop order, with its name and caption, as in the menus; up to 4 in
    a row, in balanced rows (7 = 4 + 3), each in the middle, two to a row on phones. "Shop all
    pieces" below.
  - **Picked for you**: the first four pieces of the collection marked for it, in the Shop order, as
    the shop's own cards on the solid tone; "View all" opens the collection.
  - **Photos**: one matching set in the same warm, low light (`design/PHOTO-SOURCES.md` "Room
    photos"). This is the brief for Casamia's own photoshoot: one wide photo (16:9) for each room,
    the main piece in the middle, so it works as a tall card and as its page's opening.
- **The header over the hero: soft shade (A)**: the header stays transparent with white words
  over the hero, on a soft dark shade that fades into the photo, so the words reach 4.5:1 on
  bright photos too (the mockup's plain white words measured 2–3.5:1). Turns solid paper on scroll
  as before. Since 11 Dec 2026 (Adel, option B, after the code review found some words at 3.4 on
  one photo) the shade is longer and softer: it fades out 56 px below the header. A browser test
  measures each word on its own on every hero photo, at 8 screen sizes from 375 to 2560 px.

## Homepage part 2 (Adel, 11 Dec 2026, from design samples)

Samples: https://claude.ai/artifact/Ly6wo42MuQBn63Hs3fhMGQ (task T119). Adel picked:

- **The whole page, in order**: hero, sale banner, Rooms, Mattresses banner, For every corner of the
  home, Shop the look, Picked for you, collections, Made to measure, designer spread, showroom, reviews; then the
  footer (part 1's order as of 16 Dec 2026, the collections' large photos as of 17 Dec 2026, then
  part 2's, as Adel set them on 5 and 6 Dec 2026).

- **Made to measure, the designer spread, the booking drawer and the showroom: as in the mockup**
  (A), with small fixes that keep the look: the designer's text says "made-to-measure piece"
  (the header word) instead of "bespoke piece"; a missing name, a wrong mobile or a wrong email
  gets a short message under its field in the visitor's language (the mockup only turned the line
  red); in Arabic the drawer opens from the left; focus stays inside the drawer and Escape closes
  it; the second day offered and 15:00 are picked to start with, as in the mockup, so a visitor
  only types a name and a mobile. The days show at once as two full weeks, seven to a row, so
  each column is one weekday (Adel, 13 Dec 2026, option B); the mockup's single sideways row hid
  most of them on a phone.
- **The drawer sends the request** (feature 005, phase 4; chosen while Adel was away, 26 Dec 2026, for
  their review): the look stays; what is new is drawn from it. Empty chips hold the days' place while
  they load. A full time, and a day with none left, is a chip on the second background, crossed out, with
  "Days and times crossed out are full." under them. A message about the days (none left, just taken, not
  loaded) stands under "Choose a day" with the errors' red line beside it, and gets the focus; one about
  sending stands above the button. Both offer "Message us on WhatsApp" when it helps, and everything
  typed stays. The button reads "Sending…" while the request is on its way.
- **Mobile from outside Egypt: a country code list (C)** (Adel, 12 Dec 2026): the "+20" before
  the mobile field gets a small arrow and opens the device's own list of countries, Egypt first
  and picked, then a short list, then "Other countries", which loads every other country by
  name when it is picked and opens the list again where the browser allows it. The field itself
  keeps digits only, as they are typed or pasted (A).
  The countries are in `docs/decisions.md`.
- **Reviews: one at a time, centred (A)**: one large serif quote, the name or initials under it,
  then a "01 / 03" counter with Previous and Next. Nothing moves by itself; with one review there
  are no buttons; with none the section is hidden. An Arabic review reads right to left on the
  English site too. The placeholder reviews say they are placeholders (reviews are never invented)
  until approved reviews from verified buyers arrive with the catalogue (feature 002).
- **Links (A)**: the header's "Made to measure" and "Showroom", the footer's "Made to measure" and
  its Contact "Showroom" link scroll to the homepage's Made to measure and showroom sections until
  those pages exist.
- **Categories from the admin (phase 5)**: the card sections, the menus and the footer show the
  categories as the owner sets them in the admin (name, Arabic name, caption, photo, homepage
  section, order); a section with no category marked for it is left out. With the backend down
  the site shows its last saved copy; with none, the category cards, menus and footer columns are
  left out and every other section shows. Until then the placeholder catalogue fills them in with
  the placeholder photos (`design/PHOTO-SOURCES.md`).

**Improvements over the mockup (phase 5)**, each keeping the look:

- A missing name, a wrong mobile or a wrong email gets a short message under its field, in the
  visitor's language (the mockup only turned the line red).
- The mobile field accepts the ways people type a number: a leading 0, +20 or 0020, spaces or
  dashes, and Arabic digits.
- In Arabic the drawer opens from the left; focus stays inside the drawer and Escape closes it.
- The designer's text says "made-to-measure piece", the header's word, instead of "bespoke piece".
- The quote marks follow the language: “ ” in English, « » in Arabic.
- The placeholder reviews say they are placeholders, so no review is ever invented.
- After the code review of 12 Dec 2026 (Adel's picks in `docs/decisions.md`):
  - On a tablet, the first tap on Furniture or another group opens its room cards; a second tap,
    or the panel's "All" link, follows the link (the mockup's menu opened only on mouse hover).
  - Escape still closes the phone menu and the booking drawer after a click on their text.
  - The photos in the menu do not grow on hover when the visitor asks for reduced motion.
  - A page that fails shows a quiet error page like the 404, with "Try again" and a link home,
    in the visitor's language (2A); the mockup had none.
  - The browser tab and a phone's home screen show a serif "C" until the logo arrives (3A).

**The real catalogue on the homepage (Adel, 17 Dec 2026, feature 002, T101)**, samples:
https://claude.ai/artifact/TXs2s4sM7QR6GYBDFNsCy1:

- **Collections: large photos (A)**, right after "Picked for you": side by side, the name in large
  serif letters over the foot of the photo, with "Shop the collection" under it. One collection
  alone, or the last of an odd number, takes the full width; on phones they stack. The owner marks
  a collection "Large photo" in the back office; it shows once it has a photo and a published
  piece. With none marked the section is left out.
- **The number of pieces**: beside the name on the Rooms cards, under the line in "For every corner
  of the home", and as a small number beside each sub-category on a shop page. A category with no
  pieces shows no number.

## Shop pages (Adel, 16 Dec 2026, from design samples)

Samples: https://claude.ai/artifact/Pi3Nrw3kpPbsbJbHeUrVUq (feature 002, task T034). Adel picked:

- **How a page opens: the photo fills the top (A, Adel, 16 Dec 2026, after his review;
  https://claude.ai/artifact/RmTSUEibKvE9DUFq8pf6Z3)**. It replaced the photo band of the first
  samples, whose plain title on a page without a photo he found poor. Every shop page opens with a
  large photo (about 72% of the window's height, 68% on phones) that starts under the top bar, with
  the header over it in white, as on the homepage. Over the photo's foot, centred: the large serif
  title, one line, and the sub-categories that hold published pieces as a row of words, "All" first
  and underlined. The header turns solid as the photo leaves.
  - The photo: a category's or collection's own; a category without one borrows the first one among
    its sub-categories; the Sale uses the sale banner's first photo; All pieces, and any page still
    without a photo, uses the homepage hero's first photo. So no page opens with a bare title.
  - The line: a category's caption; the sale banner's title on the Sale; "Every piece, for every
    room of the home." on All pieces; none on a collection.
- **Filters and sort: one Filter button and a panel (A)**. A quiet row: Filter, underlined, at the
  start, how many pieces are left in the middle, "Sort: Featured", underlined, at the end. Filter opens a panel from the start side with Price
  (from, to), Colour, Material, Size and Ready to ship, and "Clear filters" and "Show {n} pieces"
  at its foot. The chosen filters show under the row, each with its own ×, then "Clear filters".
  On phones, "Filter and sort (n)" opens one full-screen panel with the sorts first. Only values
  some piece on the page has are offered.
- **The pieces: like a magazine, on one solid background (B, Adel, 16 Dec 2026, after his review;
  https://claude.ai/artifact/Ayect3NBQgTkV4Q3BELH6M)**. It replaced the first pick, four to a row
  as in Picked for you, whose mixed photos and small plain text he found poor; he asked to "keep
  the background solid". Every piece stands whole, never cut off, on one warm tone (`tile`). Pieces
  come in groups of five: on computers a wide piece leads with one beside it, then a row of three;
  on phones the lead takes the whole width, then pairs. The owner's Shop order says which pieces
  lead. Under each: the name in the serif, the material line in grey, the price; during a sale, the
  sale price with the regular price struck through beside it. No badge on the photo.
  - The photo: the piece alone on a white background. The shop turns the white into the tone, so
    any photo taken on white matches the rest. This is the brief for Casamia's own photoshoot: the
    whole piece, white background, the same soft light, landscape 3:2.
- **Show more: an outlined button (B)**. A thin line that fills as the list grows, "24 of 31
  pieces", and an outlined "Show more" button like "Book a free consultation".
- **Empty pages (as shown)**: a centred serif line and an underlined way back: "No pieces match
  these filters." with "Clear filters"; "Nothing here yet." or "No pieces are on sale right now."
  with "Shop all pieces".

Where the built pages go beyond the samples:

- Soft shades behind the white words keep them readable over any photo, a white one included
  (measured in `e2e/listing.spec.ts`).
- A photo without a focus of its own is cut low (70% down), where the furniture stands.
- A price is applied on Enter or on leaving the field, with no extra button; Arabic digits work.

## Product page (Adel, 17 Dec 2026, from design samples)

Samples: https://claude.ai/artifact/JpacXLCJU4wpnxihAE7Fjx (feature 002, task T057). Adel picked:

- **One large photo, small ones beside (B)**, like Ariika. On computers: a column of small
  photos, the large photo beside it, and the details on the right; on phones the large photo,
  then the small photos in a row, then the details. The first photo is the piece alone on the
  shop's solid tone, as on the shop pages; the photos after it (rooms, close-ups) fill their frame.
  A tap or click on the large photo opens the larger view.
- **The details, in this order**: the category path, the name in the serif, the material line,
  the price with "VAT included" (during a sale, the regular price struck through beside it), the
  sizes as outlined boxes, the fabrics as round photos with the chosen one's name, "Order fabric
  samples" under them (only while the fabric swatches product is published), "Add to bag" as a
  dark full-width button, then Dimensions (length × width × height in cm), Making ("Ready to
  ship" or "Made to order in {n} weeks") and Delivery, each a row with a thin line under it, and
  last "About this piece" and "Care".
- **Arrows on the sides of the large photo, with the next photo inside (Adel, 17 Dec 2026, option
  B2)**: on computers, a frosted circle on each side, halfway up. They slide in while the mouse is
  on the photo, so at rest the piece has the photo to itself. Under the mouse a circle opens and
  shows the photo it goes to, with the arrow over it. After the last photo comes the first. None for
  a piece with one photo, and none on phones, which swipe. Samples:
  https://claude.ai/artifact/EkhaeSHygwKygYKmnfFpDT (where; he picked B, one on each side) and
  https://claude.ai/artifact/CarTdH9sxKkgGJnfKvPWWw (finer and livelier; he picked B2).
- **The larger view**: the photo on a dark background, filling the screen, with "2 / 4", Close,
  and arrows on computers; on phones a swipe moves between the photos. Escape or Close goes back.
- **The choice it opens on** is the cheapest, so the price is the one on its card; the page address
  keeps the size and fabric picked, and a fabric's own photos come first once it is picked.
- **A product with one choice** shows no size or fabric boxes.

### Custom sizes (Adel, 17 Dec 2026, from design samples)

Samples: https://claude.ai/artifact/LR9JMcp4UFfoCZZqusUg4E and
https://claude.ai/artifact/J5y1J5i9m2CmDEki8LFW6D (feature 002, task T072). Adel picked:

- **Sofas: sliders with a drawing (C).** "Custom size" is the last box in the sizes row. Picking it
  opens a thin line drawing of a sofa with its length, depth and height marked (the side being
  changed is darker), and under it one slider per side: the side's name and its size above the
  line, the smallest and biggest size under its ends. They start from the size the shopper was on.
  The price at the top, the size beside "Size" and the Dimensions row follow.
- **Mattresses: the two sliders picked on 15 Dec 2026**, width and length, opened the same way,
  without a drawing.
- **Beyond the limits: the line appears at the end of a slider (A).** Under a slider at its smallest
  or biggest size: "Need a bigger or smaller size? Ask us on WhatsApp". For a size outside the
  limits (an old shared link), "We'll price this size for you" takes the price's place and "Ask on
  WhatsApp" the place of "Add to bag"; WhatsApp opens with the product and size written.
- **While a slider moves** the price is lighter and follows about four times a second; it is full
  ink once it is the price of the size on screen.
- **In Arabic, sizes read right to left**, as the size names typed in the back office do: 120 × 200
  has 120 first, at the right. This also changed the Dimensions row.

## Search (Adel, 17 Dec 2026, from design samples)

Samples: https://claude.ai/artifact/W5j7euvb8w4Z3fPXvdv9Sc (feature 002, task T095). Adel picked
**A, a panel from the header**:

- The header's Search opens a paper panel that slides down under the header, over the dimmed page.
  One large serif line, "What are you looking for?", with a thin line under it.
- Before typing: the rooms as words (the categories the owner places under Rooms), each leading to
  its page.
- While typing: up to five pieces, each whole on the solid tone with its name and price; "{n}
  pieces" at the start of the foot and "See all {n} pieces" at its end. No match: 'No piece
  matches "x". Try one of these:' and the rooms.
- Enter, or "See all", opens the results page. Escape, Close or a click on the dimmed page closes
  the panel.
- On phones Search is in the menu. The panel fills the window under the header, the rooms stand one
  under the other in the serif, and the pieces are rows: a small photo, then name and price.
- **The results page** (the same in every sample): no opening photo. The words stand in the same
  large serif line at the top, ready to change, then the shop pages' own Filter, count, Sort and
  pieces, the best match first. No match: 'No pieces match "x".' and the rooms; nothing typed:
  "Search the shop by name, material or room." and the rooms.

Where the built search goes beyond the samples: a quiet "Close" at the end of the panel's line (the
sample had no way to close it on a phone).

## Shop the look and Recently viewed (Adel, 17 Dec 2026, from design samples)

- **A look** (option A, https://claude.ai/artifact/SokgFoMnfvrLex5YPUDLbn): the photo across the
  whole window, 16:9, with quiet round pins, frosted like the product photo's arrows, that breathe
  slowly. Pointing at a pin, or the keyboard on it, opens a paper card beside it: the piece on the
  solid tone, its name, material line and price, and "View details". On phones the photo is taller
  than the window is wide and slides sideways, and the card stands under it, the first piece's to
  begin with.
- **One product in several places** (a table sold with its chairs; option A,
  https://claude.ai/artifact/4vPQmcVYojWpw5qjxMXTSq): all its pins light up together, thin lines
  draw themselves from the first one to the others, the other pieces' pins step back, and there is
  one card with one price. The look counts it once.
- **The looks page** (Adel's idea; option 1, https://claude.ai/artifact/PrTbqwz1BvbJYb92B53zUr): the
  large serif title, one line, then one look after another, each with its name and how many pieces
  it has.
- **On the homepage** (option B, the same samples): the first look's photo without its pins, with
  "Shop the look" over it and "All looks" under, like the Mattresses banner, after "For every corner
  of the home".
- **On a product's page**: under the details, every look the piece is in, with "All looks".
- **Recently viewed** (option A, https://claude.ai/artifact/6X1tVgjc9EvFr4k1AuFz7Y): the shop's cards
  with their prices in one row that slides sideways, like Rooms and with the same arrows, at the
  end of a product's page.

## Reviews (Adel, 19 Dec 2026, from design samples)

From the samples page https://claude.ai/artifact/VdRa5fS2j9DACuk1Xbquy1.

- **On a product's page: a list under the piece (A)**: a section of its own after the details and
  before "Shop the look". The large serif title "Reviews" and the count ("3 reviews") on the
  left, every approved review on the right, newest first, between thin lines: the text in the
  large light serif, then the name in small capitals and the date ("12 November 2026"). On phones
  the title comes first and the reviews follow. Each text keeps its own language and direction;
  the name and date line follows the page. A piece with no approved reviews has no section.
- **On the homepage**: unchanged in look. The reviews switched "On homepage" in the back office
  replace the placeholders, newest first; until any are, the placeholders stay.
- **Back office page "Reviews" (A)**: under "Custom size rules" in the admin menu. Tabs Waiting,
  Approved and Rejected with their counts; each review shows its full text, name, language, date,
  product (a link) and order. Waiting: Reject and Approve on the row. Approved: the "On homepage"
  switch and Reject. Rejected: Approve, so a wrong click can be undone (question 3, A).

## The bag (Adel, 20 Dec 2026, from design samples)

From the samples page https://claude.ai/artifact/WV4DriRRYD7e4bn5gTs54X (feature 003, T009).

- **After "Add to bag": a panel from the side (A)**: it slides in from the right (from the left
  in Arabic), like the booking drawer, over the dimmed page; on phones it covers the screen. Title
  "Added to your bag" and Close; the piece on the shop's tile with its name, choice and price;
  "In your bag: 1 piece, EGP 68,000"; the dark "View bag" button and "Keep shopping" under it.
  Close, Escape and a click outside close it; focus stays inside. "Bag (n)" changes at once.
- **The bag page: the summary beside the pieces (A)**: the title "Your bag" and the count, the
  pieces on the left and, on computers, a summary panel on the right on the second background that
  stays in view (Pieces, Delivery "Added at checkout", Total, "Includes EGP … VAT (14%)", the
  dark "Checkout"). Each line: the photo on the shop's tile, the name in the serif, the choice or
  custom measurements, "Made to order, ready in about N weeks" or "Ready to ship", − 1 + and
  Remove, and the line total (with "… each" when there are several). On phones the summary
  follows the pieces. The summary's small text is ink, not mute: mute on paper2 is 4.2:1 (Tokens).
- **Changing a quantity: quick presses, a number to type, a line along the box** (Adel, 20 Dec
  2026, https://claude.ai/artifact/SrRsnKXQqpgHeyXpL4HMDq: option C for the wait, then "the best
  practice" for the presses): every press of − or + counts at once and the bag is saved once, half
  a second after the last press; the number can also be typed (Arabic digits too) and is saved on
  Enter or leaving the box; a typed 0 removes the piece (FR-004), and 100 or more is refused whole
  with "Choose a quantity from 1 to 99.", the number staying as it was (never cut to two digits).
  When the shop refuses a change, the bag is read again so every number is the shop's; it is read
  again too each time its tab is shown, and "Bag (n)" follows other tabs the same way. Until
  the shop has answered, a thin ink line runs along the bottom of the − n + box in the reading
  direction; the prices and totals change only with the shop's answer. With reduced motion the
  line stands still across the box. Remove saves at once.
- **Pieces that changed**: a price change is said under the piece ("The price has changed since
  you added it. It was …"). A piece that cannot be ordered stays faded, its price struck through
  and left out of the totals, with "Sold out", "No longer available" or "This size can no longer
  be ordered online" with "Ask on WhatsApp", and Remove; "Checkout" turns pale under "Remove the
  pieces marked above to check out."
- **The empty bag**: the title, "Your bag is empty." and the link "Explore the shop".
- **"Sold out" on the product page: a pale button (A)**: "Add to bag" becomes a pale "Sold out"
  that cannot be pressed, for the choice that sold out; the Making row is left out meanwhile.

## Checkout and the order page (Adel, 22 Dec 2026, from design samples)

From the samples page https://claude.ai/artifact/FdWrUhtRwVCRyhQMF9N8kQ (feature 003, T026–T028):
A for every question.

- **Checkout: two columns, like the bag (A)**: "Back to bag", the title "Checkout"; on the left
  three parts divided by lines: Contact (Full name; Mobile with the booking drawer's country code
  list, Egypt first; Email with "Your order's confirmation and its link come here."), Delivery
  address (Governorate, a list of the 27 in the page's language; City or area, Street, Building,
  Floor, Apartment and Landmark, the last three "optional") and Payment (one bordered choice,
  "Cash on delivery", with the fixed note). Fields are the booking drawer's underlined ones. On the
  right, the summary panel on the second background that stays in view: "Your order", each piece
  on the shop's tile with its choice or measurements and making time, Pieces, Delivery, Total,
  "Includes EGP … VAT (14%)" and the dark "Place order". On phones the summary follows the
  details. One page, no steps.
- **The fee and the messages (A, as shown)**: under the governorate, "Delivery to Alexandria:
  EGP 1,500, once for the whole order." (0 shows "Free"). A governorate without a fee: a note on
  the second background, "Delivery to Luxor can't be booked online yet. Message us on WhatsApp and
  we'll arrange it." with "Order on WhatsApp", and the summary's delivery shows "—" with no Place
  order. No governorate with a fee: "Online orders aren't open yet. Message us on WhatsApp to
  order." Field messages under each field, the line turning #9a3b2b (booking drawer). "We couldn't
  place your order…" and "The total has changed since you opened checkout…" in a bordered box
  above the summary, the changed piece saying "The price has changed. It was …".
  - As built: the bordered box sits inside the summary, just above "Place order", so on a phone
    it is next to the button pressed. It names the piece when one price changed ("…: the Nile sofa
    is now EGP 69,000."), and says it without a name when several did. Also in the box: "Delivery
    to this governorate can't be booked online now…" and "Too many orders were placed from your
    connection just now…". A piece that can no longer be ordered sends the shopper back to the bag,
    which marks it. "Place order" says "Placing your order…" while it waits. Enter in a field
    places nothing.
- **The order page: a thank-you band, then the order (A)**: right after placing, a band on the
  second background with "Thank you, Mona.", "Your order 1042 is placed. We've emailed the details
  to …" and three short next steps, each under a thin ink line (made to order and when; the team
  may call on the mobile, cash on delivery; keep this page's link). Below it, on every visit, the
  order in two columns: "Order 1042" with a "Placed" badge and the date, then Delivery address,
  Contact and Payment ("To pay on delivery: EGP …") on the left, the summary panel on the right.
- **The emails: like the site, with photos (A)**: the paper background, the wordmark, a lighter
  sheet 600 px wide; "Thank you, Mona", the lead, the dark "View your order" button, each piece
  with its photo, the totals and VAT line, the address, the payment with its note, what happens
  next, and a short footer. Right to left in Arabic. The team's "New order" email is plain, in
  English: number, customer, mobile, governorate, total, language and "Open in the back office".

## Following an order (Adel, 22 Dec 2026, from design samples)

From the samples page https://claude.ai/artifact/85zeYSqt42d8y4e9mbKsUb (feature 003, T063, T071):
B, B, A, A, A, A.

- **The order page's status: two steps on a line (B)**: under "Order 1042", in place of the badge
  and the date, a thin line from "Placed 22 Dec" to "Delivered" (grey until it happens, then with
  its day) or to "Cancelled 24 Dec". Under it, a note on the second background when there is
  something to say: a request waiting ("You asked to cancel this order on 23 December. Our team
  will reply by email."), declined ("…declined on 24 December, so your order goes on…"),
  delivered ("For a return, or anything about your pieces, message us on WhatsApp.", with the
  link) and cancelled ("This order is cancelled. There is nothing to pay."). Payment says "To pay
  on delivery: …", "Paid: …" or "Nothing to pay".
- **Since feature 005, its steps** (chosen while Adel was away, `docs/decisions.md`): Placed, In
  production (when something is made to order), Ready, then Delivered or Cancelled. On a computer they
  stay along the same thin line; on a phone they go down the page, a dot each. The line is ink up to
  where the order stands and grey after it, and where it stands is in medium weight. An order with
  pieces of both kinds says "Your pieces arrive together, once the last one is made." under its
  pieces; checkout says in about how many weeks. Once a delivery day is agreed, the last step is
  "Delivery, Wed 6 Jan, 10 am to 2 pm" in ink with an empty dot, and a courier stands under the steps
  with "Follow your parcel".
- **"Ask to cancel": a window over the page (B)**: a quiet underlined link, "Ask to cancel this
  order", under the details while the order is placed and no request waits. It opens a window over
  the dimmed page: "Ask to cancel", "Our team will look at your request and reply by email.
  Nothing is cancelled until they do.", "Reason, optional" (up to 1,000 characters), the dark
  "Send request" and the link-style "Keep my order". Sent, the window closes and the page shows
  the waiting note.
- **The back office panel: all in the one panel (A)**: see `apps/backend/src/admin/README.md`,
  "An order's page".
- **"Order delivered" and "Order cancelled": like "Order placed", with the photos (A)**: delivered
  says "Enjoy your new pieces, Mona", the day, "Tell others what you think" with each piece's
  photo and its own "Write a review" (the order page until reviews come, part 6), "View your
  order" and WhatsApp for returns. Cancelled says "As you asked, we've cancelled your order 1042"
  after a request, or "We've cancelled your order 1042" when the team cancelled it, "There is
  nothing to pay", and "View your order".
- **The request's emails: short letters (A)**: "We've received your request" with the reason the
  customer gave, and "Your order goes on" when declined, each with "View your order". The team's
  "Cancellation request for order 1042" is plain, in English, like "New order": customer, mobile,
  reason, total, language, "Nothing is cancelled until you accept it on the order." and "Open in
  the back office".

## Codes and offers (Adel, 23 Dec 2026, from design samples)

From the samples page https://claude.ai/artifact/BeY8JNRnc73W8rxL6HYN2V (feature 003, T084):
B, A, A, A, A.

- **The code field: always open (B)**: at the top of the bag's "Summary" and of checkout's "Your
  order", a "Code" label over a field and a quiet "Apply" button beside it. Refused, one short
  line under it with a red dot ("This code has ended.", "This code works on orders of EGP 50,000
  or more."…), and the amounts stay as they were. Applied, the field gives way to "SHOWROOM10
  applied" and a "Remove" link. A code the shop took off later says so once, with its reason.
  After Apply, focus moves to "SHOWROOM10 applied", so it is read out; after Remove, back to the
  field. Past 10 tries in 10 minutes: "Too many tries. Please wait a few minutes and try again."
- **The discount and free delivery in the amounts: on their own lines (A)**: "Code SHOWROOM10" on
  its own line with "− EGP 2,580", after "Pieces"; a fee an offer waives is crossed out, then
  "Free". No "You save" line. The same lines show in the bag, at checkout, on the order page and
  in "Order placed".
- **The back office "Codes and offers" page: two lists on one page (A)**: see
  `apps/backend/src/admin/README.md`, "Codes and offers".
- **The messages, the order panel and the team email: as shown (A)**: the panel gets "Coupon code"
  and "Delivery fee" rows; "New order" gets "Coupon code" and "Delivery" lines.

## Accounts and the wishlist (Adel, 23 Dec 2026, from design samples)

Picked from https://claude.ai/artifact/PyyWG3FbfJsxoH8JMyjjr6 (all A).

- **Signing in: one quiet column (A)**: like the shop's message pages: "Sign in", one line ("No
  password needed. Enter your email and we'll send you a link to sign in."), the email, "Email me
  a link", and "New to Casamia? Your account is made the first time you sign in." Each next
  moment replaces the form in the same place: "Check your email" (the address, "works once,
  within 30 minutes", spam folder, send again, another email); "Signing you in…" while the link
  opens; "This link can't be used" with the email filled in and "Email me a new link"; the
  "too many links" message under the button.
- **The account: one area with its menu (A)**: "Account" opens the orders. "Your account" and
  "Signed in as {email}" on top; a menu at the start of the page (Orders, Addresses, Wishlist,
  Sign out), on a phone a row of words above. "Your orders": number, "Placed {day}", the status
  with its dot, the total; newest first, guest orders with the same email included. One order
  opens the order page (status line, Ask to cancel) inside the account, with "Your orders" to go
  back.
- **Saved addresses: cards, changed on the page (A)**: the default first, marked "Default"; "Edit",
  "Delete", "Make default"; "Add an address" as a dashed card. Editing or adding opens the
  checkout's fields in place of the card, with "Use as my default address", "Save address" and
  "Cancel". Deleting asks "Delete this address?" on the card ("Delete", "Keep it").
- **Checkout signed in: the fields filled in, a saved-address choice above them (A)**: contact
  and the default address filled in; "Saved addresses" above the address switches between them
  (each fills in its name and mobile too) or to "A new address", which empties the city, street,
  building, floor, apartment and landmark (the name, mobile and governorate stay); a new address
  shows "Save this address for next time", ticked to start with. A guest sees "Have an account? Sign in to use your saved details."
  at the top.
- **The header's "Account"**: the same word signed in or out; it leads to sign in or to the
  account. On a phone it stays in the Menu.
- **The "Sign-in link" email: like the order emails, with a button (A)**: the wordmark, "Sign in
  to Casamia", one line, "Sign in" as a button, the link written out under it, and "If you didn't
  ask to sign in, you can ignore this email…".
- **"Save to wishlist": words with a small heart, under "Add to bag" (A)**: "Save to wishlist",
  then "Saved to your wishlist" with the heart filled; pressing again removes. A guest goes to sign
  in with "Sign in to save the {piece} to your wishlist. It's saved as soon as you're in."
- **The wishlist page: a grid like the shop's (A)**: photo, name and today's price (a sale's old
  price struck through), "Remove" under each, newest first; "Nothing saved yet…" when empty.

## Newsletter and reviews (Adel, 24 Dec 2026, from design samples)

Picked from https://claude.ai/artifact/EYnqKXwd3VVxpxDrA98ZaQ (all A).

- **The "Welcome" email: like the other emails, words and a button (A)**: the wordmark,
  "Welcome to Casamia", "Thank you for signing up. We'll write when there are new pieces and
  fabrics to see.", "Explore the shop" as a button, and at the foot "You're receiving this
  because {email} signed up for our newsletter." with "Unsubscribe". No photo. Sent once to a new
  address, in its page's language; again only after unsubscribing and signing up again.
- **The unsubscribe page: unsubscribed as the page opens (A)**: one quiet column like the sign-in
  pages. The page itself (not the link) takes the address off the list as it opens, so mail
  scanners that open links unsubscribe nobody: "Unsubscribing…", then "You're unsubscribed" with
  "{email} won't receive our newsletter any more. You can sign up again at the foot of any page."
  and "Back to the shop". A wrong or cut link: "This link doesn't work" and "We couldn't find this
  sign-up. Please use the whole link from our email." Opening it again confirms again.
- **The footer's messages (A)**: the footer as before; while sending the button reads
  "Subscribing…"; a new or a known address gets the same thank-you; new: "We couldn't sign you up
  just now. Please try again." and "Too many sign-ups from here just now. Please try again
  later." (10 an hour from one address).
- **"Write a review": a link on each piece, the form in a window (A)**: on a delivered order's
  page (and the account's), "Write a review" under each piece in "Your order" opens a window like
  "Ask to cancel": "Review the {piece}", "Your review" (at least 10 characters, up to 2,000),
  "Name to show" filled in as the first name and the last name's initial ("Mona H.", up to 60),
  "Our team reads each review before it appears on the piece's page.", "Send review" and
  "Cancel". Sent, the piece shows "Thank you. Your review will appear once our team has read it.";
  later "Reviewed". An order not delivered shows no link. Each "Write a review" in the "Order
  delivered" email opens the page with that piece's window open.

## Paying online (Adel, 24 Dec 2026, from design samples)

Feature 004, phase 1. Picked from https://claude.ai/artifact/2sB6Ty8E83b9AwNPX7f79n (all A).

- **Checkout's payment: "Pay online" first and picked (A)**: under "Payment", "Pay online" with
  "On Paymob's secure page." and the ways switched on as small chips (Card, Apple Pay, Mobile
  wallet, valU, souhoola, seven; brand names as the brands write them), then "Cash on delivery"
  with 003's note. With paying online off, cash on delivery alone, as in 003. The button reads
  "Place order and pay" while "Pay online" is picked, and takes the shopper to Paymob's page.
- **While a payment is open (A)**: checkout and the bag open with a note under the title, "Your
  payment is open on Paymob's page. Your bag is kept as it is until {time}.", with "Return to
  payment" (hidden once that time has passed) and "Pay on delivery instead". The bag adds "While
  your payment is open, the bag can't be changed."; its pieces and checkout's details are
  dimmed and can't be changed; "Place order" is not offered meanwhile.
- **The page after Paymob: quiet and centred (A)**: "Confirming your payment…" with "This
  usually takes a few seconds. Please keep this page open." and a small turning ring (still for
  "less motion"). After 2 minutes: "We'll email you as soon as your payment is confirmed.",
  "Your bag is kept. If the payment doesn't go through, you'll find it as you left it." and
  "View bag". Paid, the order's page opens with the thank-you.
- **When paying online doesn't work (A)**: a message at the top of checkout, with a dark ink edge
  on its start side like checkout's other messages (the sample's rust red marks only fields to fix
  in the shop; listed in the phase 1 PR): "Your payment didn't go through, so no order was placed.
  Try again, or choose cash on delivery." with the bag and the details as they were; or "Paying
  online is not available right now. You can place your order with cash on delivery, or try again
  later." with cash on delivery picked.
- **The order page of an order paid online (A)**: in the Payment block where cash on delivery
  shows in 003: "Paid online", then each payment as "Card ending 4242 · 24 Dec 2026" (or the way's
  name without a card), then "Paid: EGP 69,500" (laid out as a list since phase 2, below). The
  thank-you says "Your order is paid in full."
  instead of paying in cash on delivery.
- **The emails (A)**: "Order placed" says "Paid online · EGP 69,500 · Card ending 4242" instead of
  the cash-on-delivery note; the team's "New order" says "EGP 69,500, paid online"; the team's
  new "Money to refund: order {number}" when an order is paid twice, with the amount to give back.
- **The new texts in the code, in both languages (A)**: as for the bag and checkout
  (`docs/content-model.md`, Feature 004).

## Payments the team records (Adel, 25 Dec 2026, from design samples)

Feature 004, phase 2. Picked from https://claude.ai/artifact/K5TCfKaMFNWZQhdEXaTvs5 (all A).

- **The panel's "Payments" part (A)**: in "Casamia order", above the address: each payment as "Cash
  at the showroom · 24 Dec 2026" with who recorded it and its amount, then the totals like a
  receipt: Order total, Paid, Owed back (only when there is some) and Still to pay, in bold.
- **"Record payment" (A)**: a form sliding in from the side: how it was paid, the amount (filled
  with what is left), the date paid and a note.
- **"Remove" (A)**: asks first; the payment stays struck through with "Removed", who and when. The
  customer isn't emailed.
- **"Mark delivered" with money left (A)**: one question naming the amount, "Collected and
  delivered".
- **The order page (A)**: under "Cash on delivery" or "Paid online", a list with thin rules: each
  payment's way and amount, its day under it, a removed one struck through with "Removed"; then
  "Paid", and "Still to pay" while there is some. An order with no payment yet reads as in 003.
- **The emails (A)**: "Payment received" (how, date, paid so far, still to pay or "Paid in full")
  for each payment recorded; "Order delivered" gains "Paid in full · EGP 40,000".
- **The new texts in the code (A)**: `docs/content-model.md`, Feature 004.

## Asking for a payment (Adel, 25 Dec 2026, from design samples)

Feature 004, phase 3. Picked from https://claude.ai/artifact/WHP5Ye4gQdvNdEEfxzdYgN (A for all but the WhatsApp message, B).

- **"Request payment" (A)**: a form sliding in from the side, like "Record payment", with 30% of the
  order filled in.
- **While it waits (A)**: a tinted strip above the payments, "Waiting for EGP 25,547", who asked and
  until when the link works, with "Send on WhatsApp" (dark), "Copy link", "Record as paid" and
  "Change amount". Once paid the strip goes, and the payment says which request it was.
- **The WhatsApp message (B)**: the fuller one: who writes, what it is for, the amount, the rest for
  delivery, the link and until when.
- **The pay page (A)**: quiet and centred: "Payment for order 1045", the amount large, "Pay EGP
  25,547", the ways to pay, the rest for delivery, until when, WhatsApp to ask, "View your order".
  Paid: "Thank you, Karim". Ended or replaced: says so, with the way on.
- **The order page (A)**: a strip under the status with "Pay now", on the soft paper with an ink
  line at its start; its text is ink, as the soft grey is too faint on that background.
- **The two emails, the two settings and all texts in the code (A)**: `docs/content-model.md`.

## Booking drawer

Opens from the right on any "Book a free consultation" link. Title "Book a free consultation",
sub "100% free, with no commitment. About one hour with our designer." Questions: Where shall we
meet? (At the showroom / In your home / By video call); What are you planning? (One piece / A
room / A whole home); Choose a day (the next 14 days, Fridays included, all at once as two weeks
of seven, each box with its weekday) + time (11 am, 1 pm, 3 pm, 5 pm, 7 pm; Adel, 13 Dec 2026), with a
small "Egypt time" under them for visitors abroad; Your details (Full name, Mobile with a country code list that
starts on +20, Email optional, Anything we should know?). Button "Request appointment",
note "We call you within a day to confirm. The consultation is free, there is nothing to pay."
Then a "Thank you" state. In the mockup it sends nothing; in the real build it creates a booking in
the admin.

## Open design items

- Eastern/Arab models in designer and showroom photos: revisit with the real photoshoot.
- The shop pages, the product page, the bag, checkout, the order page, the account and the wishlist
  are designed (above).
