# Feature Specification: Catalogue

**Feature Branch**: `002-catalogue` (its phases, each on its own branch and pull request, are set
in the plan, as for feature 001)

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "Feature 002", the catalogue as listed in `docs/phases.md` ("After
feature 001") and set out in `docs/decisions.md` and `docs/tech-spec.md`.

This feature puts Casamia's products in the shop. The owner adds products in the back office with
English and Arabic text, photos, standard sizes, fabrics from one shared library, prices that
include VAT, a lead time and a delivery class. Shoppers browse them on category, collection, sale
and search pages with filters, study each piece on its own page, price a custom sofa or mattress
size, tap pieces in a room photo ("Shop the look"), and find the pieces they looked at before. The
homepage's "Picked for you", "{n} pieces" counts and collections start showing the real catalogue.
Buying arrives with feature 003 (cart and checkout): in this feature the product page shows where
"Add to bag" will be, and that place leads to the coming-soon page, like the header's Bag link
today.

## Clarifications

### Session 2026-12-15

- Q: How does a library fabric's price difference apply to standard and custom sizes (a fixed
  amount, a percentage, or a price typed for each size and fabric)? Samples:
  https://claude.ai/artifact/SAMma4D7mH2epqNdpsZyQt → A: "Each variant by fabric has its own
  price" (Adel). The owner types a price for every size in every fabric of a product; the library
  holds no price difference; a custom size in a fabric is worked out from the standard sizes in
  that fabric (220 cm velvet EGP 75,000 and 260 cm velvet EGP 87,500 → 240 cm velvet
  EGP 81,250). Recorded in `docs/decisions.md`, Products.
- Q: Are product types (sofas, armchairs, TV units, plates) sub-categories or a filter?
  Sketches: https://claude.ai/artifact/SJvHw2Sws7y6JBSnedNw3F#q1 → A: Sub-categories (option A,
  Adel). The owner adds them under a room or group in the back office, as Bookcases and Cushions
  are added today; each has its own page, "{n} pieces" count and place in menus; there is no
  separate type field.
- Q: How do product sale prices and the homepage's sale banner and top-bar sale line fit
  together? Sketches: https://claude.ai/artifact/SJvHw2Sws7y6JBSnedNw3F#q2 → A: Each product has
  its own sale amount, the Sale page lists the pieces on sale, and the top bar's sale line and
  the homepage's sale section stay advertising the owner writes on the content page, as today
  (Adel: "don't complicate things"). Nothing on them is worked out from product prices.

### Session 2026-12-16

From the fixes after `/speckit-analyze` (samples: https://claude.ai/artifact/ABMusNweBoWPKKoGwSh2BD):

- Q: A size typed with a fraction (220.5 cm) in the back office? → A: "Acceptable with no
  rounding" (Adel). Standard sizes keep fractions as typed; custom sizes stay whole cm.
- Q: Can a choice with no stock be ordered? → A: Yes, "Allow backorder" is ticked for you on
  every new choice; the owner unticks it for a one-off piece (Adel, option A).
- Q: When do the "{n} pieces" counts arrive? → A: With the homepage update (Adel, option B);
  category pages link their sub-categories without numbers until then.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The owner puts products in the shop (Priority: P1)

The owner adds a product in the back office: its name, description, material line and care notes
in English and Arabic; its photos, each with English and Arabic alt text; its categories and
collections; its standard sizes and fabrics, each size with its length, width, height and weight,
and each size in each fabric with its own price in whole pounds; its lead time in weeks; its delivery class (parcel or
team); which library fabrics it offers; and, for sofas and mattresses, its custom size rule or
none. Once published, it shows on the storefront in both languages.

**Why this priority**: every other story shows products; without this one there is nothing to
show.

**Independent Test**: in the back office, create a sofa with two standard sizes and three library
fabrics, English and Arabic text, four photos with alt text, a lead time and team delivery,
place it in Living and publish it. Within 5 minutes it appears on the Living page and on its own
page, in both languages, with the typed prices labelled "VAT included".

**Acceptance Scenarios**:

1. **Given** the owner is signed in to the back office, **When** they create and publish a product
   with English and Arabic text, photos with alt text, categories, standard sizes with prices,
   lead time and delivery class, **Then** the storefront shows it in both languages within
   5 minutes.
2. **Given** a published product, **When** the owner changes its price, text or photos, or hides
   it, **Then** the storefront shows the change within 5 minutes; a hidden or draft product shows
   nowhere (pages, counts, search, homepage, sitemaps).
3. **Given** the fabric library, **When** the owner adds a fabric (photo, English and Arabic name)
   and picks it on several products, **Then** changing its photo or name once
   changes it on every product that offers it; its price on each product is the one the owner
   types for each size in that fabric.
4. **Given** a price with piasters typed in the back office, **When** the owner saves, **Then** it
   is refused with a message: typed prices are whole pounds.
5. **Given** the store, **Then** Egypt has a 14% VAT rate and every product price and delivery
   price is entered and shown with VAT included.
6. **Given** a product with no Arabic translation for a text, **Then** the Arabic site shows the
   English text for that field, as for categories today.

---

### User Story 2 - A shopper browses a category, collection or the sale (Priority: P1)

A shopper opens a category (a group such as Furniture, or a room such as Living), a collection or
the sale, and sees its products as photo cards with name, material line and price, in the owner's
order. They sort and filter the list and open a piece.

**Why this priority**: browsing by room and category is how the homepage and menus lead into the
catalogue; it is the main way shoppers find a piece.

**Independent Test**: with the test catalogue loaded, open `/en/shop/living` and `/ar/shop/living`:
every published product of Living and its sub-categories shows, in the owner's order, with its
price; sort by price and filter by colour and "Ready to ship" change the list correctly; a product
card opens the product page.

**Acceptance Scenarios**:

1. **Given** a category with products in it and in its sub-categories, **When** a shopper opens
   its page, **Then** they see every published product of the category and its sub-categories,
   each once, in the owner's order, with photo, name, material line and price.
2. **Given** a product on sale, **Then** its card shows the sale price and the regular price
   struck through.
3. **Given** a category page, **When** the shopper sorts by "Price: low to high", "Price: high to
   low" or "Newest", or goes back to the owner's order, **Then** the list follows that order.
4. **Given** the filters (price range, colour, material, size, ready to ship), **When** the shopper
   picks one or more, **Then** only products matching all of them show, the page address keeps
   them (a shared link or the Back button gives the same list), and clearing them shows the full
   list.
5. **Given** a category with sub-categories (Storage with Bookcases, Shoe cabinets), **Then** its
   page links to each sub-category that has published products (their counts come with story 6),
   and each opens
   its own page at `/{language}/shop/<handle>`.
6. **Given** a category with more than 24 products, **Then** the first 24 show and the rest load
   in steps of 24 as the shopper asks for more, keeping sort and filters.
7. **Given** a category or collection with no published products, or filters that match nothing,
   **Then** the page says so and offers a way back (clear the filters, or the shop's categories).
8. **Given** a collection the owner created, **When** a shopper opens `/en/collections/<handle>`,
   **Then** they see its products in the owner's shop order.
9. **Given** products with an active sale price, **When** a shopper opens `/en/sale`, **Then**
   every such product shows, and none whose sale has ended.

---

### User Story 3 - A shopper studies a piece on its page (Priority: P1)

On a product page the shopper sees large photos they can zoom, the name and material line, the
price with "VAT included", the standard sizes and fabrics to pick from, the dimensions of the
chosen size, the lead time (or "Ready to ship"), how it is delivered, the description and care
notes, and a way to order a fabric swatch.

**Why this priority**: the product page is where a shopper decides; furniture at this price is
bought on its details.

**Independent Test**: open a product with two sizes and three fabrics in both languages: picking a
size changes the price and dimensions; picking a fabric shows its photo and name and the matching
price; the gallery opens a larger view that closes with Escape; the lead time and delivery line
match the product's settings.

**Acceptance Scenarios**:

1. **Given** a product with several photos, **When** the shopper taps or clicks a photo, **Then** a
   larger view opens that they can move through and close (also with the keyboard: arrows and
   Escape).
2. **Given** a product with standard sizes and fabrics, **When** the shopper picks a size and a
   fabric, **Then** the page shows that choice's price with "VAT included", its length × width ×
   height in cm, and the fabric's photo and name; the page address keeps the choice, so a shared
   link opens the same one.
3. **Given** a choice whose stock is above zero, **Then** the page says "Ready to ship"; otherwise
   it shows the product's lead time in weeks.
4. **Given** the product's delivery class, **Then** the page shows the matching delivery line
   (team: delivered and installed by Casamia's team; parcel: delivered by courier).
5. **Given** a product that offers library fabrics, **Then** the page links to the fabric swatch
   product, where a shopper can order samples (paid for in the cart, feature 003).
6. **Given** a product with one standard size and no fabric choice, **Then** no option pickers
   show, only its price, dimensions and details.
7. **Given** the place for "Add to bag", **When** the shopper uses it, **Then** it leads to the
   coming-soon page until feature 003 makes it work.
8. **Given** an address `/en/products/<handle>` that matches no published product, **Then** the
   branded 404 page shows, drawn on the server.

---

### User Story 4 - A shopper prices a custom size (Priority: P2)

On a sofa or mattress that takes custom sizes, the shopper sets their own size and sees its price,
worked out by the shop from the product's standard sizes and its size rule. The owner sets up the
size rules on a "Custom size rules" page in the back office and picks one rule (or none) on each
product.

**Why this priority**: made to measure is a core part of Casamia's offer, and its prices must be
exact; it builds on the product page (story 3).

**Independent Test**: on a mattress with the Mattress rule and standard sizes 120 × 200 at EGP
15,000, 150 × 190 at EGP 17,500, 160 × 200 at EGP 20,000 and 180 × 200 at EGP 24,000, set
130 × 195 cm with the sliders: the page shows EGP 17,500. Set 200 × 210 cm: EGP 28,000. On a sofa
with the Sofa rule and one standard size 220 × 95 × 80 cm at EGP 68,000, set 242 × 100 × 85 cm:
EGP 83,658.

**Acceptance Scenarios**:

1. **Given** a sofa with the Sofa rule (size = volume, straight line) and standard sizes 220 cm at
   EGP 68,000 and 260 cm at EGP 80,000 (same width and height), **When** the shopper sets 240 cm,
   **Then** the price is EGP 74,000.
2. **Given** a sofa with one standard size 220 × 95 × 80 cm at EGP 68,000, **When** the shopper
   sets 242 cm long (same width and height), **Then** the price is EGP 74,800; at
   242 × 100 × 85 cm it is EGP 83,658 (83,657.89 rounded to the nearest pound).
3. **Given** any rule, **When** the custom size is smaller than the smallest standard size,
   **Then** the price is the smallest standard size's price.
4. **Given** a mattress with the Mattress rule (size = area, next size up), **When** the shopper
   sets 170 × 200 cm between 160 × 200 (EGP 20,000) and 180 × 200 (EGP 24,000), **Then** the price
   is EGP 24,000; at 200 × 210 cm, bigger than the biggest, it is 24,000 × 42,000 ÷ 36,000 =
   EGP 28,000.
5. **Given** a mattress page, **Then** the shopper sets width and length with two sliders from 70
   to 300 cm in 1 cm steps, with no typed box and no ticks, and the price updates as they move;
   the sliders work with the keyboard (arrow keys move 1 cm).
6. **Given** a size outside the rule's limits (Sofa to start: length 130–320 cm, width 75–120 cm,
   height 65–100 cm; Mattress: each side 70–300 cm), **Then** the page shows no price and offers
   WhatsApp instead.
7. **Given** a worked-out price, **Then** it was worked out by the shop's backend, rounded to the
   nearest whole pound (50 piasters and up rounding up), and the page shows that rounded amount;
   the browser never works out a price on its own.
8. **Given** the "Custom size rules" page, **When** the owner edits a rule's name, sides, price
   method or smallest and biggest size per side, **Then** every product using it follows; a rule
   in use cannot be deleted, and the page says how many products use it.
9. **Given** a product whose standard sizes lack a side the rule needs (for example no height for
   the Sofa rule), **When** the owner picks that rule, **Then** the back office refuses and says
   which sizes need which side.
10. **Given** a product with another option besides size (such as firmness), **Then** the custom
    size is worked out from the standard sizes that share the shopper's chosen value of that
    option.
11. **Given** a product on sale, **Then** the custom size is worked out from the sale prices of its
    standard sizes while the sale lasts.
12. **Given** a sofa page, **Then** the controls for its three sides are those Adel picks from
    samples when the product page is designed (sliders like the mattress, or another control).
13. **Given** a sofa in linen and velvet with 220 cm velvet at EGP 75,000 and 260 cm velvet at
    EGP 87,500, **When** the shopper picks velvet and sets 240 cm, **Then** the price is
    EGP 81,250, worked out from the velvet standard sizes only.

---

### User Story 5 - A shopper searches the shop (Priority: P2)

From the header's Search, a shopper types words in English or Arabic and sees the matching
products, with the same sort and filters as category pages.

**Why this priority**: some shoppers know what they want ("velvet sofa", "مرآة"); search lets them
skip the menus. With about 100 products it complements browsing rather than replacing it.

**Independent Test**: with the test catalogue, search "sofa" on `/en` and "كنبة" on `/ar`: the
matching products show; filtering by material narrows them; a search with no match says so and
offers the categories.

**Acceptance Scenarios**:

1. **Given** the header's Search, **When** the shopper opens it, types words and confirms, **Then**
   the search page lists the published products whose name, material line or category name match,
   in the language of the site, and the page address keeps the words.
2. **Given** a product's full English or Arabic name, **When** the shopper searches it, **Then**
   that product is the first result.
3. **Given** search results, **Then** the shopper can sort and filter them exactly as on a category
   page.
4. **Given** words that match nothing, **Then** the page says no piece matched and offers the
   shop's categories.

---

### User Story 6 - The homepage and menus show the real catalogue (Priority: P2)

The homepage's "Picked for you" shows real products the owner picks; category cards show how many
pieces each holds; collections get a photo, an order and a show/hide switch in the back office;
category links move to their final addresses.

**Why this priority**: the approved homepage already has these places; this story fills them with
real data, which the shop needs before launch.

**Independent Test**: in the back office, mark a collection for "Picked for you" and put four
products in it; within 5 minutes the homepage shows those four in the shop order, and "View all" opens
the collection's page. The Living card shows the number of published pieces in Living and its
sub-categories.

**Acceptance Scenarios**:

1. **Given** the collection the owner marks for "Picked for you", **Then** the homepage section
   shows its first four published products in the owner's order, each with photo, name, material
   line and price, and "View all" opens that collection's page; with no such collection or no
   products in it, the section is left out.
2. **Given** a category card on the homepage or in a menu that shows "{n} pieces", or a
   sub-category link on a category page with its count, **Then** n is
   the number of published products in that category and its sub-categories, each counted once.
3. **Given** a collection, **When** the owner sets its photo (with English and Arabic alt text), its
   English and Arabic name, its place in the order and whether it is shown, **Then** the storefront
   follows within 5 minutes; a hidden collection's page answers 404.
4. **Given** any link to a category, **Then** it uses `/{language}/shop/<handle>` (today's `/c/`
   links are renamed); products use `/{language}/products/<handle>` and collections
   `/{language}/collections/<handle>`; a product's address never changes when it moves category.
5. **Given** the backend is unavailable, **Then** these sections behave as categories do today: the
   last saved copy, or the section left out when there is none.

---

### User Story 7 - A shopper shops the look (Priority: P3)

The owner creates "looks": a room photo with pins on the pieces in it, each pin linked to a
product. A shopper taps a pin to see that piece's name, photo and price, and opens its page.

**Why this priority**: Casamia's signature feature (`docs/plan.md`); it sells whole rooms, but the
shop works without it.

**Independent Test**: in the back office, create a look from a living-room photo with three pins on
three published products; on a page that shows the look, each pin shows its piece's name and price
and opens its product page, with a mouse, by touch and with the keyboard.

**Acceptance Scenarios**:

1. **Given** the back office, **When** the owner creates a look (photo with English and Arabic alt
   text, English and Arabic name) and places pins on the photo, each linked to a product, **Then**
   the storefront shows the look with its pins within 5 minutes.
2. **Given** a look on a page, **When** the shopper taps, clicks or focuses a pin, **Then** a small
   card shows the piece's photo, name and price with a link to its page; a screen reader hears each
   pin as the piece's name.
3. **Given** a pin whose product is hidden or deleted, **Then** that pin does not show; a look with
   no pins left is not shown.
4. **Given** a look, **Then** it shows on the looks page, which the homepage leads to, and on the
   product pages of the pieces pinned in it (Adel, 17 Dec 2026, instead of the room's page).
5. **Given** one product that stands in several places in the photo (a dining table sold with its
   chairs), **When** the owner pins each place to that product, **Then** pointing at any of them
   shows them all as one piece, with one card and one price, and the look counts it once (Adel,
   17 Dec 2026).

---

### User Story 8 - A shopper finds the pieces they looked at (Priority: P3)

Product pages show the pieces the shopper viewed recently, kept only in their own browser.

**Why this priority**: furniture is bought over several visits; this saves the shopper searching
again. It needs no account.

**Independent Test**: open three product pages, then a fourth: its "Recently viewed" row shows the
first three, the most recent first; closing and reopening the browser keeps them; clearing the
browser's site data empties the row.

**Acceptance Scenarios**:

1. **Given** a shopper has opened product pages, **When** they open another product page, **Then**
   it shows up to 8 recently viewed pieces, the most recent first, without the current one.
2. **Given** the list, **Then** it is kept only in the shopper's browser: nothing is sent to the
   shop or tied to a person, and it works the same in both languages.
3. **Given** a recently viewed product that has since been hidden or deleted, **Then** it no longer
   shows in the row.
4. **Given** a shopper with no recently viewed pieces, **Then** the row is not shown.

---

### User Story 9 - A shopper reads approved reviews on a product page (Priority: P3)

A product page lists the approved reviews of that product, written by verified buyers. The team
approves each review in the back office before it shows, and picks which approved reviews the
homepage's reviews section shows.

**Why this priority**: reviews build trust, but they need delivered orders, which come with later
features; this story builds where they are kept, approved and shown.

**Independent Test**: with test reviews (some approved, some waiting, some rejected) on a product,
its page lists only the approved ones, newest first; approving a waiting one in the back office
makes it appear within 5 minutes; picking it for the homepage shows it in the reviews section.

**Acceptance Scenarios**:

1. **Given** a product with approved reviews, **Then** its page lists all of them, newest first,
   each with the reviewer's shown name, the date and the text; a product with none shows no
   reviews section.
2. **Given** a review waiting for approval or rejected, **Then** it shows nowhere on the
   storefront.
3. **Given** the back office, **When** a team member approves or rejects a review, **Then** the
   storefront follows within 5 minutes.
4. **Given** approved reviews the team picks for the homepage, **Then** the homepage's reviews
   section shows them; until any are picked it keeps today's labelled placeholder reviews.
5. **Given** a review, **Then** it is linked to a delivered order of that product, so only verified
   buyers' reviews exist; customers write them from their delivered order once order history
   exists (feature 003).

---

### Edge Cases

- A product in several categories appears in each, once per page, and counts once in each
  category's "{n} pieces".
- A product with no photo shows a quiet placeholder of the page's paper colour, never a broken
  image; it cannot be published without at least one photo.
- A sale that ends (the owner's end date has passed) stops showing sale prices, the sale page drops
  the product, and custom sizes go back to regular prices; a sale with no end date lasts until the
  owner ends it.
- A percentage sale works out each price and rounds it to the nearest pound: 15% off EGP 47,990 =
  40,791.50 → EGP 40,792.
- A custom size exactly equal to a standard size costs that standard size's price.
- A slider moved quickly asks the backend only for the size where it stops (or at a steady pace),
  and the page always shows the price for the size on screen, never an older answer.
- If the backend cannot price a custom size (unavailable or too slow), the page says the price
  cannot be shown right now with a way to try again; it never shows a guessed or old price.
- A product whose size rule is removed by the owner stops pricing custom sizes at once (the
  backend refuses), and its custom size controls leave the product page within 5 minutes; a page
  still showing them hides them as soon as the backend answers that the product has no rule.
- A product, category or collection handle that changes leaves the old address answering 404
  (nothing has launched, so no old links exist outside the site).
- Very long names (English or Arabic) wrap within cards and pages without breaking the layout or
  scrolling sideways at 375 px.
- A filter value used by no published product is not offered; a filter combination that matches
  nothing shows the empty state with "Clear filters".
- A search with only spaces or symbols shows the empty search page, not every product.
- Arabic pages show prices as "68,000 ج.م" with Western digits; mixed English names inside Arabic
  text read in the right order.
- When the backend is unavailable, listing and product pages show their last saved copy (at most
  5 minutes old in normal operation) and, with none, the friendly error page with "Try again".
- Reduced motion: the gallery, look pins and any new movement change without animation.

## Requirements *(mandatory)*

### Functional Requirements

**Products in the back office**

- **FR-001**: The owner MUST be able to create, edit, publish, hide and delete products in the back
  office, each with: English name, description, material line and care notes, and their Arabic
  translations; photos, each with English and Arabic alt text, in an order the owner sets;
  categories (any number) and at most one collection; colour and material tags; lead time in
  weeks; delivery class (parcel or team); the library fabrics it offers; and a custom size
  rule or none.
- **FR-002**: A product's standard options (size, fabric, and others such as firmness) MUST become
  its sellable choices, each with its length, width and height in cm (fractions such as 220.5 kept
  as typed, never rounded), weight in kg and its own EGP price in whole pounds, typed by the owner
  (so each size in each fabric has its own price); stock MUST be kept for choices that are ready to
  ship, and every new choice MUST be orderable with no stock (set automatically; the owner turns
  it off for a one-off piece).
- **FR-003**: Prices typed in the back office MUST be whole pounds; a price with piasters MUST be
  refused with a message.
- **FR-004**: The store MUST have Egypt's 14% VAT as its tax rate, with every product price and
  delivery price including VAT; the storefront MUST say "VAT included" under product prices.
- **FR-005**: A product MUST NOT be publishable without at least one photo, an English name and a
  price for every standard choice.
- **FR-006**: The back office MUST have a fabric library: each fabric or finish has a photo and an
  English and Arabic name; each product picks which library fabrics it offers. The library holds no price: prices are on the product's choices (FR-002).
- **FR-007**: The owner MUST be able to sell fabric swatches as a small product of their own (web
  address `fabric-swatches`, data model D16), at a price they set (zero makes them free); product
  pages that offer library fabrics MUST link to it while it is published.
- **FR-008**: Product types (sofas, armchairs, TV units, plates) MUST be sub-categories the owner
  adds under a room or group in the back office, like Bookcases and Cushions today, each with its
  own page, "{n} pieces" count and place in menus; products have no separate type field.

**Prices, sales and rounding**

- **FR-009**: Every price the shop works out (a custom size, a percentage sale) MUST be rounded to
  the nearest whole pound, 50 piasters and up rounding up, when it is worked out; that amount is
  the one shown (and, from feature 003, charged).
- **FR-010**: The owner MUST be able to put each product (or one of its choices) on sale with its
  own amount, a sale price or a percentage off, with an optional start and end date; while it is
  on sale, the storefront shows the sale price with the regular price struck through. The top
  bar's sale line and the homepage's sale section stay advertising the owner writes on the content
  page, with their own optional end date, as in feature 001; their link leads to the Sale page.
- **FR-011**: Prices MUST be shown as "EGP 68,000" in English and "68,000 ج.م" in Arabic, with
  Western digits in both.

**Custom sizes**

- **FR-012**: The back office MUST have a "Custom size rules" page listing each rule's name, the
  sides the customer sets, how the price moves (volume in a straight line, or area to the next
  size up), and the smallest and biggest size per side, in whole cm; the owner can add, edit and
  delete rules, except that a rule in use cannot be deleted and the page shows how many products
  use it.
- **FR-013**: The shop MUST start with two rules: Sofa (volume = length × width × height, straight
  line; length 130–320 cm, width 75–120 cm, height 65–100 cm) and Mattress (area = width × length,
  next size up; each side 70–300 cm). The limits are editable.
- **FR-014**: Each product MUST take one rule or none; a product can take a rule only when every
  standard size has the sides the rule needs, and the back office says which sizes lack which
  side.
- **FR-015**: Straight-line rule: between two standard sizes, the price MUST move in a straight
  line from one standard price to the other according to the size (volume); smaller than the
  smallest standard size keeps its price; bigger than the biggest MUST cost `biggest price × size ÷
  biggest size`.
- **FR-016**: Next-size-up rule: up to the smallest standard size the price MUST be the smallest's;
  between two standard sizes it MUST be the price of the next standard size up; bigger than the
  biggest MUST cost `biggest price × size ÷ biggest size`.
- **FR-017**: With another option besides size (such as firmness), the standard sizes used MUST be
  those with the same value of that option as the shopper's choice.
- **FR-018**: Custom prices MUST be worked out by the backend from the product's current prices
  (sale prices during a sale) and rounded as in FR-009; the storefront MUST show the backend's
  amount and never work one out on its own.
- **FR-019**: Outside a rule's limits the product page MUST show no price and offer WhatsApp.
- **FR-020**: On a mattress the shopper MUST set width and length with two sliders from 70 to 300
  cm in 1 cm steps (no typed box, no ticks), with the price updating as they move; on a sofa the
  controls MUST be those Adel picks from samples.
- **FR-021**: The page MUST always show the price of the size on screen: a slow or failed answer
  for an older size is never shown, and a failure says the price cannot be shown right now.
- **FR-022**: Sliders and every custom size control MUST work with the keyboard and announce their
  value to screen readers.
- **FR-023**: Custom-size choices MUST be kept on the product page's address so a shared link
  opens the same size; putting them in the bag and on the order comes with feature 003.
- **FR-024**: A custom size in a fabric MUST be worked out from the standard sizes in that same
  fabric (as for any other option, FR-017): with 220 cm velvet at EGP 75,000 and 260 cm velvet at
  EGP 87,500, 240 cm velvet costs EGP 81,250.

**Category, collection, sale and search pages**

- **FR-025**: Each category MUST have its page at `/{language}/shop/<handle>`, listing every
  published product of the category and its sub-categories once, in the owner's order, with links
  to its sub-categories that have published products; `/{language}/shop` MUST list every
  published product (the homepage's "Shop all" links lead there).
- **FR-026**: Each shown collection MUST have its page at `/{language}/collections/<handle>`,
  listing its published products in the owner's shop order (one order for every page, data model
  D11).
- **FR-027**: The sale page `/{language}/sale` MUST list every published product with an active
  sale price.
- **FR-028**: The search page MUST find published products whose name, material line or category
  name match the shopper's words, in the site's language (English or Arabic), with a product's
  full name bringing it first; empty or symbol-only searches show the empty state.
- **FR-029**: Category, collection, sale and search pages MUST offer sorting (the owner's order,
  newest, price low to high, price high to low) and filters (price range, colour, material, size,
  ready to ship) that combine, only offer values some listed product has, and are kept in the
  page address.
- **FR-030**: These pages MUST show 24 products at first and load more in steps of 24 on request,
  keeping sort and filters.
- **FR-031**: Product cards MUST show the first photo, name, material line and price (sale price
  and struck regular price during a sale), and open the product page.
- **FR-032**: Empty pages (no products, no match) MUST say so and offer a way back.

**Product page**

- **FR-033**: Each published product MUST have its page at `/{language}/products/<handle>`; the
  address MUST NOT change when the product moves category; an unknown or hidden handle MUST answer
  with the branded 404, drawn on the server.
- **FR-034**: The product page MUST show: a photo gallery that opens a larger view (keyboard:
  arrows and Escape; touch: swipe), the name, material line, the chosen choice's price with "VAT
  included", option pickers (fabrics with their photo and name), the chosen size's length × width
  × height in cm, "Ready to ship" or the lead time in weeks, the delivery line for its class, the
  description, the care notes and the swatch link when fabrics are offered.
- **FR-035**: The chosen options MUST be kept in the page address so a shared link opens the same
  choice; a product with a single choice shows no pickers.
- **FR-036**: The page MUST show the place for "Add to bag", leading to the coming-soon page until
  feature 003.

**Homepage, menus and addresses**

- **FR-037**: "Picked for you" MUST show the first four published products of the collection the
  owner marks for it, in its order, with "View all" opening that collection; with none, the
  section is left out.
- **FR-038**: Category cards that show "{n} pieces", and the sub-category links on a category
  page, MUST count the published products of the category and its sub-categories, each once.
- **FR-039**: Collections MUST be added, edited, ordered, shown or hidden in the back office, each
  with a photo and its English and Arabic alt text and an English and Arabic name; the storefront
  follows the owner's order and hides hidden ones.
- **FR-040**: All category links MUST move from `/c/<handle>` to `/{language}/shop/<handle>`.

**Shop the look**

- **FR-041**: The owner MUST be able to create, edit and delete looks: a photo with English and
  Arabic alt text, an English and Arabic name, the room (category) it belongs to, if any, and pins
  placed on the photo, each linked to a product. Several pins MAY link to one product.
- **FR-042**: The storefront MUST show every look, in the owner's order, on the looks page
  (`/{language}/looks`), reached from the homepage, and on the product pages of its pinned pieces;
  each pin opens a small card (photo, name, material line, price, link) by tap, click or keyboard
  focus, and is named for screen readers; the pins of one product light up together, with one card,
  and count once; pins of hidden or deleted products do not show, and a look with no pins left is
  not shown.

**Recently viewed**

- **FR-043**: Product pages MUST show up to 8 recently viewed products, most recent first, without
  the current one, kept only in the shopper's browser (nothing sent to the shop); hidden or deleted
  products drop out; with none, the row is not shown.

**Reviews**

- **FR-044**: The shop MUST keep product reviews, each linked to a delivered order of that product,
  with the reviewer's shown name, text, language, date and status (waiting, approved, rejected),
  and whether the team picked it for the homepage.
- **FR-045**: The back office MUST let the team approve, reject and pick reviews for the homepage.
- **FR-046**: A product page MUST list all its approved reviews, newest first; waiting and rejected
  reviews show nowhere; a product with none shows no reviews section.
- **FR-047**: The homepage's reviews section MUST show the approved reviews picked for it; until any
  are picked it keeps today's labelled placeholders.

**Languages, search engines, speed and access**

- **FR-048**: Every new page MUST exist in English and Arabic, mirrored right to left for Arabic,
  with product, fabric, collection and look texts translated in the back office and the English
  text shown where an Arabic one is missing.
- **FR-049**: Product, category, collection and sale pages MUST carry their own title ("{name} ·
  Casamia"), description, canonical address and links to the other language; product pages MUST
  carry product data for search engines (name, photo, price in EGP, availability); every published
  product, category and collection MUST be in the per-language sitemaps. Staging stays out of
  search engines.
- **FR-050**: When the backend is unavailable, listing and product pages MUST show their last saved
  copy and, with none, the friendly error page with "Try again"; custom size prices are never
  shown from a saved copy.
- **FR-051**: Changes in the back office MUST show on the storefront within 5 minutes.
- **FR-052**: New pages MUST meet the site's bars: no sideways scroll at 375, 768, 1440 and 2560 px
  in both languages; the main photo shown within 2.5 s on a mid-range phone over 4G; no serious or
  critical issue in the automated accessibility audit; everything usable by keyboard with a visible
  focus mark; alt text on every product photo; nothing moves with reduced motion.

**Design, content and data decisions**

- **FR-053**: Before any new page or section is built, Adel MUST see the options (samples) and pick
  one; new pages follow the approved homepage's direction and taste rules.
- **FR-054**: For every new text, image, link or setting shown, Adel MUST be asked whether it is
  fixed in code or editable in the back office, and the answer recorded in `docs/content-model.md`.
- **FR-055**: Every new or changed data structure MUST be shown to Adel with options and approved
  before it is built. Approved so far: the custom size rule (`docs/decisions.md`, Products) and
  the catalogue's data model, decisions D7–D16 (`data-model.md`, Adel, 15 Dec 2026), with the
  changes of 16 Dec 2026 (sizes keep fractions; new choices orderable with no stock).

**Tests**

- **FR-056**: Money code MUST be fully tested: both size-rule methods, smaller than the smallest and
  bigger than the biggest, the side limits, the other-option case, custom sizes in each fabric,
  rounding to the pound, percentage sales and VAT shown; every worked example in
  `docs/decisions.md` MUST be a test.
- **FR-057**: Every story and acceptance scenario MUST have automated tests (unit, backend
  integration, browser tests in both languages at phone and desktop widths, accessibility), in the
  same pull request, with coverage at least 99% and 100% on money code.

### Key Entities *(include if feature involves data)*

- **Product**: a piece Casamia sells. English and Arabic name, description, material line and care
  notes; photos with English and Arabic alt text; categories; at most one collection; colour and
  material tags; its place in the shop order; lead time in weeks;
  delivery class (parcel or team); offered library fabrics; custom size rule or none; shown or
  hidden.
- **Product choice (standard size and fabric)**: one sellable combination of a product's options,
  with length, width, height (cm, fractions kept), weight (kg), its own price in whole pounds
  including VAT, typed by the owner, and stock when ready to ship; orderable with no stock unless
  the owner turns that off.
- **Library fabric or finish**: photo, English and Arabic name; shared by every product that
  offers it; no price of its own.
- **Custom size rule**: name, measure (area or volume), price method (next size up or straight
  line), smallest and biggest length, width and height in cm; used by any number of products.
  Structure approved on 15 Dec 2026.
- **Sale price**: a product's or choice's own sale amount (a sale price or a percentage off), with
  optional start and end dates; separate from the homepage's sale advertising.
- **Collection**: English and Arabic name, photo with alt text, its products, place in the
  collection order, shown or hidden, and whether it feeds "Picked for you".
- **Look**: a photo with English and Arabic alt text, an English and Arabic name, its room
  (category), and pins, each a point on the photo linked to a product.
- **Review**: a product, a delivered order, the reviewer's shown name, the text and its language, a
  date, a status (waiting, approved, rejected) and whether it is picked for the homepage.
- **Tax rate**: Egypt, 14%, with prices entered including VAT.
- **Recently viewed list**: kept only in the shopper's browser; up to 8 product references, most
  recent first.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner adds a sofa with 2 sizes and 3 fabrics, English and Arabic text and 4
  photos in under 15 minutes on a first try, and it shows on the storefront within 5 minutes in
  both languages.
- **SC-002**: Every worked price example in `docs/decisions.md` comes out exactly: sofa 240 cm →
  EGP 74,000; one size, 242 cm → EGP 74,800; 242 × 100 × 85 cm → EGP 83,658; mattress 170 × 200 →
  EGP 24,000; 200 × 210 → EGP 28,000; 130 × 195 → EGP 17,500; sofa in velvet 240 cm (220 cm
  velvet 75,000, 260 cm velvet 87,500) → EGP 81,250; 15% off EGP 47,990 → EGP 40,792.
- **SC-003**: Once a custom size control stops moving, the new price shows within 1 second on a
  mid-range phone over 4G.
- **SC-004**: Sorting or filtering a list of up to 100 products shows the new list within 1 second,
  and the list holds exactly the matching products in 100% of the test cases.
- **SC-005**: Searching a product's full name, in English or in Arabic, brings it first for 100% of
  the test catalogue's products.
- **SC-006**: Product, category, collection, sale and search pages show their main photo within
  2.5 s on a mid-range phone over 4G.
- **SC-007**: At 375, 768, 1440 and 2560 px, in both languages, no new page scrolls sideways.
- **SC-008**: The automated accessibility audit finds zero serious or critical issues on every new
  page and open panel (gallery, filters, look card), in both languages, at phone and desktop widths;
  a keyboard alone operates every control with a visible focus mark.
- **SC-009**: 100% of published products, categories and collections are in the per-language
  sitemaps with their other-language link, and every product page carries valid product data with
  its price and availability.
- **SC-010**: Hidden products and collections, and waiting or rejected reviews, appear on zero
  storefront pages, counts, search results and sitemaps.
- **SC-011**: From the homepage, a shopper reaches any published product in at most 3 taps or
  clicks.
- **SC-012**: Adel approves the product, category and search pages from samples, and then on the
  built site in both languages on his phone and his 2560 px screen.

## Assumptions

- The `fabric-swatches` product is listed like any other product (shop, search, sitemaps).
- Feature 001 is merged and staging runs. The approved homepage, header, footer, language rules,
  error and 404 pages, the 5-minute saved copy of categories and the shop's addresses scheme carry
  over unchanged except where this spec says.
- Buying (bag, checkout, orders, payment) is feature 003 and 004. Until then "Add to bag" leads to
  the coming-soon page; nothing launches between the features (launch is feature 006).
- Reviews need delivered orders. This feature builds where reviews are kept, approved and shown,
  tested with test reviews; customers write them from their delivered order once order history
  exists (feature 003). Reviews have no star rating (only name, date and text), matching the
  homepage's reviews section.
- A choice with stock above zero is "Ready to ship"; any other choice can still be ordered and
  shows the product's lead time. Choices that cannot be made again are hidden by the owner.
- Filters' values come from the products: price from their prices, colour and material from the
  tags the owner gives each product (data model D10), size from their standard sizes as the owner
  names them.
- The test catalogue extends the placeholder catalogue of feature 001 with placeholder products and
  photos (listed in `design/PHOTO-SOURCES.md`), for development and tests only; staging gets only
  what the owner adds, as decided for categories.
- Search uses the shop's built-in product search; no search server (about 100 products).
- "Picked for you" is a collection the owner marks; "View all" opens it.
- Handles stay in English letters in both languages. Nothing has launched, so renamed addresses
  need no redirects.
- Prices typed are whole pounds including VAT; orders will keep the exact VAT (feature 003).

**Out of scope for this feature**: the bag, checkout, coupon codes, wishlist, order tracking and
history and the review writing form (feature 003); Paymob payments and "Request payment" (004);
production stages, delivery scheduling, consultation bookings and staff roles (005); policy pages,
cookie notice, analytics, the domain and the final photo address (006); an installment line under
prices; image search, view in your room, gift cards.
