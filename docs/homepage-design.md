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
   own workshop", "Pay in installments with valU", "No payment until we review your order".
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
    mobile); info row Address | Opening hours (placeholders "Your showroom address",
    "Saturday to Thursday, ...").
11. **Footer** (ivory): newsletter + Subscribe (in feature 001 it checks the email and says
    thank you but saves nothing; it works fully with the first feature that sends email);
    columns Shop (Living, Bedroom, Dining, Outdoor, Storage, Textiles & Decor; in the build it
    follows the admin's categories), Help (Delivery, Payment & deposits, Bespoke orders, Care),
    Contact (WhatsApp, Instagram, Showroom, العربية); huge "CASAMIA" wordmark; bottom row
    "© 2026 Casamia", payment badges (Visa, Mastercard, meeza, Apple Pay, valU; small monochrome
    outlined), "Privacy · Terms".

Also on every page: floating WhatsApp button.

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
- **Desktop menu B**: pointing at a group that has rooms (Furniture) opens a full-width panel:
  the group's name and "All Furniture" in a head row, then one photo card per room with its name
  and a short caption (the Rooms section's grammar). A group without rooms opens no panel.
- **Phone menu B**: full screen. The first screen lists the groups (serif), then Made to
  measure, Showroom, Sale, and العربية, Search, Account at the bottom. Tapping a group with rooms
  slides in a second screen of room photo tiles with "← Back" and "All Furniture". Names in
  links stay as the admin writes them (Adel, 11 Dec 2026).
- **Footer B**: Newsletter; one column per group that has sub-categories (Furniture, Tableware,
  Textiles, Decor); a More column with the other groups (Mattresses), Made to measure and Sale
  (shop structure A, 11 Dec 2026; it was "Shop"); Help; Contact; the wordmark; © year, payment
  badges, Privacy · Terms. On laptops from 1001 to 1439 px the newsletter sits on top and the
  link columns in rows of 4; from 1440 px it sits beside them, at most 7 columns to a row, with
  any more on a second row under the links (Adel, 11 Dec 2026, option B).

## Homepage part 1 (Adel, 6 Dec 2026, from design samples)

Samples: https://claude.ai/artifact/6XYFzkGMUUpUQG48h7XdDu (task T092). Adel picked:

- **Order**: top bar, header, hero, sale banner, Rooms, Mattresses banner, Storage, For the table,
  Textiles & Decor, Picked for you; then (phase 5) Made to measure, the showroom, reviews.
- **Rooms grid, balanced rows (C)**: up to 4 cards in a row; more than 4 split into two even rows
  (5 = 3 + 2, 6 = 3 + 3, 7 = 4 + 3, 8 = 4 + 4). Phones: 2 per row. Each card: photo, name,
  caption ("Sofas, armchairs, TV units"); the piece count shows only when above zero.
- **Mattresses banner: kept**, right after Rooms, full width: one photo, "Mattresses, for every
  kind of sleep." and "Shop Mattresses" (the name as the admin writes it; the photo cropped at
  its centre: Adel, 11 Dec 2026).
- **For the table: kept**, after Storage: head row with "Shop all", then one photo card per
  tableware category with a caption, as **one mosaic (C)** (Adel, 6 Dec 2026, after seeing the
  built page; samples https://claude.ai/artifact/WshdM7mdePewdUnAvf1w6e): the first category
  large (3/5 of the width), the next two stacked beside it (three with exactly 4 categories:
  Adel, 11 Dec 2026, option B); from 5, the others follow in full rows below, by the large-card
  rule. One category alone is one wide photo; two sit side by side. Phones: the first full width,
  the others two to a row, and a card left alone in a row full width.
- **Large cards (Storage, Textiles & Decor)** (Adel, 11 Dec 2026, option A): rows of 3 ending in
  rows of 2, every row full (2 = 2, 3 = 3, 4 = 2 + 2, 5 = 3 + 2, 7 = 3 + 2 + 2, 8 = 3 + 3 + 2).
  One card alone is one wide photo. Phones: a sideways scroller from 3 cards.
- **Storage only as a section**: the Rooms section shows the rooms (since shop structure A on
  11 Dec 2026: Living, Bedroom, Dining, Entrance, Outdoor); the Storage section shows the storage
  categories from their rooms (Bookcases from Living, Shoe cabinets from Entrance). Which
  category appears in which section is an admin setting (data-model D3).
- **Photos**: the four new placeholders (Mattresses; Dinnerware, Serveware, Glassware) listed in
  `design/PHOTO-SOURCES.md`.
- **The header over the hero: soft shade (A)**: the header stays transparent with white words
  over the hero, on a soft dark shade that fades into the photo, so the words reach 4.5:1 on
  bright photos too (the mockup's plain white words measured 2–3.5:1). Turns solid paper on scroll
  as before. Since 11 Dec 2026 (Adel, option B, after the code review found some words at 3.4 on
  one photo) the shade is longer and softer: it fades out 56 px below the header. A browser test
  measures each word on its own on every hero photo, at 8 screen sizes from 375 to 2560 px.

## Booking drawer

Opens from the right on any "Book a free consultation" link. Title "Book a free consultation",
sub "100% free, with no commitment. About one hour with our designer." Questions: Where shall we
meet? (At the showroom / In your home / By video call); What are you planning? (One piece / A
room / A whole home); Choose a day + time (11:00, 13:00, 15:00, 17:00, 19:00); Your details (Full
name, Mobile with +20, Email optional, Anything we should know?). Button "Request appointment",
note "We call you within a day to confirm. The consultation is free, there is nothing to pay."
Then a "Thank you" state. In the mockup it sends nothing; in the real build it creates a booking in
the admin.

## Open design items

- Eastern/Arab models in designer and showroom photos: revisit with the real photoshoot.
- Product page, category page, cart and checkout are not designed yet; they must follow these
  rules.
