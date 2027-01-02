# Content model: what is editable from the admin

Adel decides, item by item, what the admin can edit. The agent asks during front-end work and
records each answer here. "Admin" items have English and Arabic values and are read through the
storefront's content layer; "Code" items change only with a code change.

Already decided (docs/decisions.md): hero slides, sale banner, top-bar line and "Picked for you"
are admin-editable; section order and layout stay in code.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Hero | Slides (photo, caption) | Admin | | 2026-12-05 |
| Top bar | Sale line and rotating lines | Admin | | 2026-12-05 |
| Sale banner | Photos, title, text, link, end date | Admin | End date optional; when set and passed (Egypt time) the banner and the top bar's sale line are removed | 2026-12-05 |
| Picked for you | Which products | Admin | The collection marked for it (`metadata.home_section` = `picked_for_you`); its first four pieces in the Shop order | 2026-12-05 |
| Category sections (Rooms, Storage, Textiles & Decor; Mattresses banner and For the table if kept) | Which categories (groups and rooms) and collections exist, their order, photo, EN/AR name, visibility | Admin | Adel can add new groups, rooms and collections; nothing hard-coded. Starting structure in `docs/decisions.md`, final pick from design samples | 2026-12-05 |
| Navigation and footer | Category (group and room) and collection links, including the header's group words | Admin | Follow the admin's categories | 2026-12-05 |
| Reviews | Which approved reviews show on the homepage | Admin | The "On homepage" switch on the "Reviews" page (feature 002); the placeholders show until one is switched on | 2026-12-05 |
| Header | Made to measure, Showroom and Sale (words and links, after the category words) | Admin | Rename, reorder, add or remove; EN/AR | 2026-12-05 |
| Header | Wordmark, Search, Account, Bag, language switch | Code | | 2026-12-05 |
| Footer | Help links (Delivery, Payment, Cancellation policy, Made-to-measure orders, Care; Adel, 15 Dec 2026) | Admin | Rename, reorder, add or remove; EN/AR | 2026-12-05 |
| Footer | Links after the groups in the More column (Made to measure, Sale; the column was "Shop" until 11 Dec 2026) | Admin | Follows the header links answer | 2026-12-05 |
| Footer | WhatsApp number, Instagram account | Admin | Empty hides the link. Was a server setting in the plan. No floating WhatsApp button (Adel, 13 Dec 2026) | 2026-12-05 |
| Footer | Contact column's Showroom link and العربية switch | Code | | 2026-12-05 |
| Footer | Newsletter line ("New pieces and fabrics, once a month.") | Admin | EN/AR | 2026-12-05 |
| Footer | Newsletter heading, Subscribe button, thank-you and error messages | Code | | 2026-12-05 |
| Footer | Payment badges, as logos in one colour (Visa, Mastercard, Apple Pay, valU, souhoola, seven on; meeza off; Adel, 15 Dec 2026) | Admin | Each switched on or off | 2026-12-05 |
| Footer | "© <year> Casamia" (year updates itself), Privacy · Terms | Code | | 2026-12-05 |
| Layout | Section order and design | Code | | 2026-12-05 |
| Hero | Two-line serif line ("Made by hand, / for the way you live.") | Admin | EN/AR, with the slides | 2026-12-06 |
| Homepage sections | Headings (Rooms, For every corner of the home, Picked for you) and their links ("All {group}", Shop all, Shop all pieces, View all) | Code | In `messages/*.json`. The group's name in "All {group}" is the admin's, as written: "All Furniture" (Adel, 11 Dec 2026) | 2026-12-06 |
| Mattresses banner | Photo, line, link | Admin, from the category | The category marked `mattress_banner` (data-model D3) gives its photo, its caption as the line, and the link; "Shop {name}" is in code, with the name as the admin writes it ("Shop Mattresses"). The photo is cropped at its centre, so a new photo needs no setting (Adel, 11 Dec 2026) | 2026-12-06 |
| Homepage sections | Slide counters (01 / 04), "Until {date}" wording, "{n} pieces" | Code | Formats in `messages/*.json`; the values come from the content | 2026-12-06 |
| Hero and sale banner | The pause button's names for screen readers ("Pause slideshow", "Play slideshow") | Code | In `messages/*.json`, like the Search and Account buttons | 2026-12-11 |
| Made-to-measure banner | Photo, line ("Made to measure, designed with you.") | Admin | EN/AR | 2026-12-11 |
| Designer spread | Photo, quote, who says it ("Head of Design, Casamia"), text | Admin | EN/AR | 2026-12-11 |
| Designer spread | "Book a free consultation" button | Code | In `messages/*.json` | 2026-12-11 |
| Booking drawer | All its words, the three place photos, the days (14, two weeks of seven, Fridays included: Adel, 13 Dec 2026) and times (shown as am/pm) | Code | The admin calendar comes with consultation bookings (feature 005) | 2026-12-11 |
| Booking drawer | The countries in the mobile's country code list and their order | Code | The short list is in `src/lib/phone.ts`; "Other countries" (`messages/*.json`) loads every other country on demand, by name, with codes from `libphonenumber-js`; the names are the browser's, in English and Arabic | 2026-12-12 |
| Booking drawer | How many consultations can be held at the same time (a time closes when that many are confirmed) | Admin | One number, set by the owner, starting at 1 (feature 005; Adel, option B) | 2026-12-26 |
| Showroom | Title ("The showroom") | Code | Like the other section headings | 2026-12-11 |
| Showroom | Line, photo | Admin | EN/AR | 2026-12-11 |
| Showroom | Address, opening hours | Admin | EN/AR, with the WhatsApp number in the site's content; replaces the four `SHOWROOM_*` server settings of the plan. Empty leaves it out | 2026-12-11 |
| Reviews | Section name for screen readers, counter, Previous / Next | Code | In `messages/*.json`; layout A shows no visible title | 2026-12-11 |
| Categories | Name (EN), web address (handle), parent, order, shown or hidden | Admin | Medusa's own category pages. Read by the storefront from the backend since phase 5, saved for 5 minutes (data-model D1, D5) | 2026-12-11 |
| Categories | Arabic name and Arabic caption | Admin | Medusa's translations, language ar-EG; an empty one shows the English (FR-043, data-model D1) | 2026-12-11 |
| Categories | Caption (the line under the name in cards and menus) | Admin | The category's description, EN; AR as above | 2026-12-11 |
| Categories | Photo and its EN/AR alt text | Admin | The category photo panel, at the top of the right column of the category page (option A, Adel, 12 Dec 2026; data-model D2); none leaves the card without a photo | 2026-12-11 |
| Categories | Homepage section (Rooms, Storage, For the table, Textiles & Decor, Mattresses banner, or none) | Admin | Picked from a list in the same panel, stored in `metadata.home_section` (data-model D3) | 2026-12-11 |
| Error pages | Title, message, "Try again", link home | Code | In `messages/*.json`, like the 404 page. They show when something failed, the backend included, so they cannot read the admin; the usual practice for shop sites. Adel: "use the best practice" | 2026-12-12 |
| Browser tab and home screen | Icon (a serif "C" until the logo) | Code | Files in `apps/storefront/src/app/`; the logo replaces them | 2026-12-12 |
| Checkout | The note under "Cash on delivery" ("In some cases, a payment is needed to proceed with your order. If this applies to yours, we will call you." / "في بعض الحالات يلزم الدفع لمتابعة الطلب. إذا كان هذا ينطبق على طلبك، سنتصل بك.") | Code | Built with checkout in feature 003; `docs/decisions.md`, Orders and money 1 | 2026-12-13 |
| Site title and description | The shop's title and line in search results, link previews and the browser tab ("Casamia", "Furniture made by hand in our own workshop, delivered and installed anywhere in Egypt."), and "{page} · Casamia" on other tabs | Code | In `messages/*.json` (option A, Adel, 15 Dec 2026, https://claude.ai/artifact/FooZPVXtZaXMoGHFS27GhA). Product and category pages take their names from the admin when they are built | 2026-12-15 |
| Coming-soon and 404 pages | Title, line, "Back to the homepage" | Code | In `messages/*.json`, like the error pages (option A, Adel, 15 Dec 2026) | 2026-12-15 |
| Header and top bar | Phone menu's Menu, Close, Back; "Shop the sale" after the top bar's sale line | Code | In `messages/*.json` (option A, Adel, 15 Dec 2026) | 2026-12-15 |
| Footer | Column headings (More, Help, Contact) and the Contact words (WhatsApp, Instagram, Showroom) | Code | In `messages/*.json`; the links and the group columns follow the rows above (option A, Adel, 15 Dec 2026) | 2026-12-15 |
| Whole site | "Skip to content" and the names screen readers hear (main and footer menus, announcements, "We accept {methods}", the email field's label) | Code | In `messages/*.json` (option A, Adel, 15 Dec 2026) | 2026-12-15 |
| Custom sizes | Size rules (name, sides the customer sets, price method, smallest and biggest per side; to start Sofa and Mattress, mattress sides 70–300 cm) and, on each product, which rule it takes or none | Admin | Built in features 002/003; data model approved (Adel, 15 Dec 2026, `docs/decisions.md`, Products) | 2026-12-15 |

## Feature 002: catalogue

Answers for the shop pages, product page, search and the back office panels of feature 002
(`specs/002-catalogue/`), recorded as each phase asks them. PR 1 adds no text to the shop: its
only new texts are the labels of the four back office panels, which live in their code
(`apps/backend/src/admin/README.md`).

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Shop pages | Page titles (All pieces, Sale), "All", "{n} pieces", Filter and "Filter and sort", the sorts (Featured, Newest, Price, low to high, Price, high to low), the filter names (Price with From and To, Colour, Material, Size, Ready to ship), "Show {n} pieces", "Clear filters", "Show more", "{shown} of {total} pieces", the empty messages, the sale price read aloud, the search engine line | Code | In `messages/*.json` (option A, Adel, 16 Dec 2026, https://claude.ai/artifact/Pi3Nrw3kpPbsbJbHeUrVUq#texts). The Sale page is titled Sale. Arabic drafted for his review | 2026-12-16 |
| Shop pages | Category, sub-category and collection titles; the colour, material and size values in the filters | Admin | The names the owner writes for categories, collections, tags (data-model D10) and sizes; Arabic from the translation editor, the English shown when it is empty | 2026-12-16 |
| Shop pages | The opening photo | Admin | A category's or collection's own photo (the photo panel), or one of its sub-categories'. All pieces shows the hero's first photo and the Sale the sale banner's first photo, from the homepage content (options A, Adel, 16 Dec 2026, https://claude.ai/artifact/RmTSUEibKvE9DUFq8pf6Z3); with none, the hero's first photo | 2026-12-16 |
| Shop pages | The pieces' photos | Admin | A product's first photo, taken alone on a white background; the shop gives it its warm tone (Adel, 16 Dec 2026, https://claude.ai/artifact/Ayect3NBQgTkV4Q3BELH6M). The wide pieces are the 1st, 6th, 11th… in the owner's Shop order | 2026-12-16 |
| Shop pages | The line under the title | Admin, but code on All pieces | A category's caption; the sale banner's title on the Sale. On All pieces, "Every piece, for every room of the home.", in `messages/*.json` like the page's other texts | 2026-12-16 |
| Header and top bar | The piece that stands for each room in the menus, on computers and phones | Admin | Nothing to set: the first piece of that category in the Shop order, with its first photo (menu A, Adel, 16 Dec 2026, https://claude.ai/artifact/9t6Fx5RFGyQtMF9wEHeZNn) | 2026-12-16 |
| Product page | "VAT included", "Ready to ship", "Made to order in {n} weeks", the delivery lines ("Delivered and installed by our team", "Delivered by courier"), "Order fabric samples", "Add to bag" and the labels (Size, Fabric, Dimensions, Making, Delivery, About this piece, Care) | Code | In `messages/*.json` (option A, Adel, 17 Dec 2026) | 2026-12-17 |
| Product page | Custom sizes: "Custom size", the sides (Length, Width, Depth, Height), "Need a bigger or smaller size? Ask us on WhatsApp", "We'll price this size for you", "Ask on WhatsApp", "The price can't be shown right now. Try again", the message written in WhatsApp and the drawing's description | Code | In `messages/*.json` (option A, Adel, 17 Dec 2026) | 2026-12-17 |
| Product page | The sizes a customer can set, and how they are priced | Admin | Custom size rules; each product picks one or none | 2026-12-17 |
| Product page | Name, material line, description, care notes, photos and their descriptions, sizes, fabrics, prices, how it is sold (made to order or from stock), lead time, delivery class | Admin | The product's own fields and the Casamia details panel (D7, D8; how it is sold: Adel, 25 Dec 2026, https://claude.ai/artifact/WHP5Ye4gQdvNdEEfxzdYgN) | 2026-12-25 |
| Search | "What are you looking for?", "See all {n} pieces", 'No piece matches "x". Try one of these:', 'No pieces match "x".', "Search the shop by name, material or room." | Code | In `messages/*.json` (option A, Adel, 17 Dec 2026) | 2026-12-17 |
| Search | The rooms offered before typing and when nothing matches | Admin | The categories placed under Rooms ("Homepage section" in the photo panel), in their order; with none, the groups | 2026-12-17 |
| Homepage | Collections as large photos: which ones, their order, name and photo | Admin | A collection's photo panel: "Homepage section" = Large photo (`metadata.home_section` = `large_photo`), its place in the order and whether it is hidden (Adel, 17 Dec 2026, https://claude.ai/artifact/TXs2s4sM7QR6GYBDFNsCy1) | 2026-12-17 |
| Homepage | "Shop the collection" on a collection's large photo | Code | In `messages/*.json` (option A, Adel, 17 Dec 2026) | 2026-12-17 |
| Homepage, shop pages | The number of pieces on the category cards and sub-category links | Admin | Nothing to set: counted from the published products (FR-038) | 2026-12-17 |
| Looks | Each look's photo with its alt texts, English and Arabic name, room, pins and their products, its place in the order, whether it is hidden | Admin | The "Looks" page (option A, a full window, Adel, 17 Dec 2026, https://claude.ai/artifact/LH2tPy8bxetSBet5oNzdNw). The first shown look is the homepage banner's photo | 2026-12-17 |
| Looks, homepage, product page | "Shop the look", "Whole rooms, put together by us. Choose a pin to see the piece.", "All looks", "View details", "No looks yet.", "Recently viewed" | Code | In `messages/*.json` (option A, Adel, 17 Dec 2026) | 2026-12-17 |
| Product page | Recently viewed | – | Nothing to set: the last pieces the shopper opened, kept in their own browser (FR-043) | 2026-12-17 |
| Product page | "Reviews", "{n} reviews" ("1 review"), and the dates ("12 November 2026") | Code | In `messages/*.json` (option A, Adel, 19 Dec 2026, https://claude.ai/artifact/VdRa5fS2j9DACuk1Xbquy1#questions) | 2026-12-19 |
| Product page, homepage | The reviews: name, text, language, date; which show, and which show on the homepage | Admin | Written by customers from a delivered order (feature 003); approved, rejected and switched "On homepage" on the "Reviews" page (D15) | 2026-12-19 |
| Back office | Texts of the "Reviews" page (title, line, tabs, buttons, switch) | Code | In its code, English only, like the other admin pages (option A, Adel, 19 Dec 2026) | 2026-12-19 |
| Back office | Labels of the Shop order page and the "% off" panel | Code | In their code, like PR 1's panels (`apps/backend/src/admin/README.md`) | 2026-12-16 |

## Feature 003: cart and checkout

Answers for the bag, checkout, order, account, wishlist and newsletter pages, the emails and the
back office pages of feature 003 (`specs/003-cart-checkout/`), recorded as each phase asks them
(FR-044).

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Bag, product page | The bag's texts: "Your bag", "{n} pieces", "Added to your bag", "View bag", "Keep shopping", "Close", "Summary", "Pieces", "Delivery", "Added at checkout", "Total", "Includes EGP {vat} VAT (14%)", "Checkout", "Remove", "{price} each", "Made to order, ready in about {n} weeks", "Ready to ship", the notes on pieces that changed, "Your bag is empty.", "Explore the shop", "Sold out", and the short messages when something can't be done | Code | In `messages/*.json`, like the product page's other labels (option A, Adel, 20 Dec 2026, https://claude.ai/artifact/WV4DriRRYD7e4bn5gTs54X#questions) | 2026-12-20 |
| Checkout | Labels, hints, field messages, the fee lines ("Delivery to {governorate}: {fee}, once for the whole order.", "Free"), the notes for a governorate without a fee and for "online orders aren't open yet", "Order on WhatsApp", "Place order", "We couldn't place your order…", "The total has changed…" | Code | In `messages/*.json` (option A, Adel, 22 Dec 2026, https://claude.ai/artifact/FdWrUhtRwVCRyhQMF9N8kQ#q7). The WhatsApp number stays the one set in the admin (001) | 2026-12-22 |
| Checkout | The cash on delivery note | Code | Fixed by Adel's decision of 13 Dec 2026 (`docs/decisions.md`, Orders and money 1) | 2026-12-13 |
| Order page | The thanks, the three next steps, the headings, "Placed", "To pay on delivery: {total}" | Code | In `messages/*.json` (option A, Adel, 22 Dec 2026) | 2026-12-22 |
| Emails | "Order placed" (customer, both languages) and "New order" (team, English): subjects, greetings, headings, next steps, footer | Code | In `apps/backend/src/emails/messages/*.json` (option A, Adel, 22 Dec 2026); the team's address is set in the admin (D24) | 2026-12-22 |
| Back office | The Delivery fees page and the "Casamia settings" and "Casamia order" panels | Code | English, like the rest of the admin (option A, Adel, 22 Dec 2026) | 2026-12-22 |
| Order page | The status line ("Placed", "Delivered", "Cancelled" with their days), the notes for a request waiting or declined, a delivered order ("message us on WhatsApp") and a cancelled one, "Paid: {total}", "Nothing to pay", "Ask to cancel this order" and its window (heading, text, "Reason, optional", "Send request", "Keep my order") and its messages | Code | In `messages/*.json` (option A, Adel, 22 Dec 2026, https://claude.ai/artifact/85zeYSqt42d8y4e9mbKsUb#q6). The WhatsApp number stays the one set in the admin (001) | 2026-12-22 |
| Emails | "Order delivered", "Order cancelled" (with and without "as you asked"), "Cancellation request received" and "Cancellation declined" (customer, both languages), and "Cancellation request" (team, English) | Code | In `apps/backend/src/emails/messages/*.json` (option A, Adel, 22 Dec 2026) | 2026-12-22 |
| Back office | The "Casamia order" panel's new rows, "Mark delivered", the cancellation request with "Decline" and "Accept and cancel", and their confirmations | Code | English, like the rest of the admin (option A, Adel, 22 Dec 2026) | 2026-12-22 |
| Bag, checkout | The code field ("Code", "Apply", "{code} applied", "Remove"), its messages (unknown, ended, used up, below its minimum, too many tries, try again), the note while an offer's code waits for its conditions ("Code {code} is applied. Delivery becomes free once your order meets the offer's conditions.", data option A, 23 Dec 2026) and the notes when a code was taken off, the discount line "Code {code}", and "Free" after the crossed-out fee | Code | In `messages/*.json` (option A, Adel, 23 Dec 2026, https://claude.ai/artifact/BeY8JNRnc73W8rxL6HYN2V#q5) | 2026-12-23 |
| Bag, checkout, order page | Coupon codes and free-delivery offers themselves: code, amount or percentage off, end date, minimum order, uses; an offer's name, dates, governorates, categories, collections and minimum | Admin | The "Codes and offers" page (D19, D26) | 2026-12-23 |
| Emails | The code line and "Free" after the crossed-out fee in "Order placed" (both languages), and the "Coupon code" and "Delivery" lines in "New order" (team, English) | Code | In `apps/backend/src/emails/messages/*.json` (option A, Adel, 23 Dec 2026) | 2026-12-23 |
| Back office | The "Codes and offers" page (its lists, forms, confirmations and messages) and the "Casamia order" panel's "Coupon code" and "Delivery fee" rows | Code | English, like the rest of the admin (option A, Adel, 23 Dec 2026) | 2026-12-23 |
| Account | The sign-in page ("Sign in", its line, "Email", "Email me a link", "New to Casamia?…"), "Check your email" and its line, "Signing you in…", "This link can't be used" with "Email me a new link", the "too many links" message, "You're signed out." | Code | In `messages/*.json` (option A, Adel, 23 Dec 2026, https://claude.ai/artifact/PyyWG3FbfJsxoH8JMyjjr6#q8) | 2026-12-23 |
| Account | "Your account", "Signed in as {email}", the menu (Orders, Addresses, Wishlist, Sign out), "Your orders" and its rows, "You have no orders yet.", "Your addresses" and its cards' words ("Default", "Edit", "Delete", "Make default", "Add an address", "Save address", "Cancel", "Use as my default address", "Delete this address?", "Keep it") and messages | Code | In `messages/*.json` (option A, Adel, 23 Dec 2026) | 2026-12-23 |
| Checkout | "Saved addresses", "A new address", "Save this address for next time", and the guest's "Have an account? Sign in to use your saved details." | Code | In `messages/*.json` (option A, Adel, 23 Dec 2026) | 2026-12-23 |
| Header | "Account": the same word signed in or out, leading to sign in or to the account | Code | Already in `messages/*.json` (001); its link changes (option A, Adel, 23 Dec 2026) | 2026-12-23 |
| Emails | "Sign-in link" (both languages): subject, heading, line, "Sign in", "Or copy this link into your browser:", "If you didn't ask to sign in…" | Code | In `apps/backend/src/emails/messages/*.json` (option A, Adel, 23 Dec 2026) | 2026-12-23 |
| Product page, account | "Save to wishlist", "Saved to your wishlist", "Your wishlist", "Remove", "Nothing saved yet…", and the line on the sign-in page when a guest saves a piece | Code | In `messages/*.json` (option A, Adel, 23 Dec 2026, https://claude.ai/artifact/PyyWG3FbfJsxoH8JMyjjr6#q8) | 2026-12-23 |
| Footer | "Subscribing…", "We couldn't sign you up just now…", "Too many sign-ups from here just now…" (the newsletter line stays admin-editable, 001) | Code | In `messages/*.json` (option A, Adel, 24 Dec 2026, https://claude.ai/artifact/EYnqKXwd3VVxpxDrA98ZaQ#q6) | 2026-12-24 |
| Unsubscribe page | "Unsubscribing…", "You're unsubscribed" and its line, "Back to the shop", "This link doesn't work" and its line | Code | In `messages/*.json` (option A, Adel, 24 Dec 2026) | 2026-12-24 |
| Emails | "Welcome" (both languages): subject, heading, line, "Explore the shop", the foot with "Unsubscribe" | Code | In `apps/backend/src/emails/messages/*.json` (option A, Adel, 24 Dec 2026) | 2026-12-24 |
| Order page | "Write a review" and its window ("Review the {piece}", "Your review", "At least 10 characters.", "Name to show", "Shown with your review.", the team-reads note, "Send review", "Cancel"), the thank-you, "Reviewed", and its messages | Code | In `messages/*.json` (option A, Adel, 24 Dec 2026) | 2026-12-24 |
| Back office | The "Newsletter" page (title, line, columns, statuses, "Download CSV") | Code | English, like the rest of the admin (option A, Adel, 24 Dec 2026) | 2026-12-24 |

## Feature 004: payments

Answers for paying online, the payments the team records, payment requests and refunds
(`specs/004-paymob-payments/`), recorded as each phase asks them. Phase 1's samples:
https://claude.ai/artifact/2sB6Ty8E83b9AwNPX7f79n (Adel picked A for all seven, 24 Dec 2026).

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Checkout | "How would you like to pay?" with "Pay online" first and chosen ("On Paymob's secure page.", the ways to pay under it) and cash on delivery with 003's note; "Place order and pay" | Code | In `messages/*.json` (Q1 A, Q7 A). The ways shown are the ones switched on in the Paymob settings | 2026-12-24 |
| Checkout, bag | The open payment note ("Your payment is open on Paymob's page. Your bag is kept as it is until {time}.", "Return to payment", "Pay on delivery instead", "While your payment is open, the bag can't be changed.") | Code | In `messages/*.json` (Q2 A, Q7 A) | 2026-12-24 |
| Paying page | "Confirming your payment…", "This usually takes a few seconds…", after 2 minutes "We'll email you as soon as your payment is confirmed." with "Your bag is kept…" and "View bag" | Code | In `messages/*.json` (Q3 A, Q7 A) | 2026-12-24 |
| Checkout | "Your payment didn't go through, so no order was placed…" and "Paying online is not available right now…", at the top of checkout | Code | In `messages/*.json` (Q4 A, Q7 A) | 2026-12-24 |
| Order page | The payment part of an order paid online ("Paid online", "Card ending {last4}" with the amount and date, "Paid"; laid out as a list since phase 2) and the thank-you's "Your order is paid in full." | Code | In `messages/*.json` (Q5 A, Q7 A) | 2026-12-24 |
| Emails | "Order placed"'s paid line ("Paid online · {amount} · {way}"), the team's "New order" payment line, and the team's new "Money to refund" email | Code | In `apps/backend/src/emails/messages/*.json` (Q6 A, Q7 A) | 2026-12-24 |

Phase 2, the payments the team records. Samples: https://claude.ai/artifact/K5TCfKaMFNWZQhdEXaTvs5
(Adel picked A for all seven, 25 Dec 2026).

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Casamia order panel | "Payments", "Record payment" and its form, "Remove" and "Mark delivered" questions | Code | English, as the rest of the admin (Q1 to Q4 A, Q7 A). The payments themselves are recorded in the admin | 2026-12-25 |
| Order page | The ways ("Cash at the showroom", "Card at the showroom", "Cash on delivery", "Bank transfer"), "Removed", "Paid", "Still to pay" | Code | In `messages/*.json` (Q5 A, Q7 A). The team's note is never shown | 2026-12-25 |
| Emails | "Payment received", and "Order delivered"'s "Paid in full · {amount}" | Code | In `apps/backend/src/emails/messages/*.json` (Q6 A, Q7 A) | 2026-12-25 |

Phase 3, asking for a payment. Samples: https://claude.ai/artifact/WHP5Ye4gQdvNdEEfxzdYgN (Adel, 25 Dec 2026: A for all but the WhatsApp message,
B, the fuller one).

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Casamia settings (Store page) | "Share to ask for (%)" (empty: 30) and "Days a payment link works" (empty: 7) | Admin | Q7 A. What "Request payment" offers, and how long its link works; the team can change the amount on each order | 2026-12-25 |
| Casamia order panel | "Request payment" and its form, the waiting strip with "Send on WhatsApp", "Copy link", "Record as paid", "Change amount" | Code | English, as the rest of the admin (Q1 A, Q2 A, Q8 A) | 2026-12-25 |
| WhatsApp | The message "Send on WhatsApp" writes, in the order's language; the team can change it before sending | Code | In `apps/backend/src/emails/messages/*.json` (Q3 B, Q8 A) | 2026-12-25 |
| Pay page | "Payment for order {number}" with its texts, and its paid, ended and replaced states | Code | In `messages/*.json`, `pay` (Q4 A, Q8 A). The WhatsApp number is the shop's, from the admin | 2026-12-25 |
| Order page | "Please pay {amount} so we can start your order.", "Until {date}", "Pay now" | Code | In `messages/*.json`, `order.request` (Q5 A, Q8 A) | 2026-12-25 |
| Emails | "Payment requested" (customer) and "Requested payment paid" (team) | Code | In `apps/backend/src/emails/messages/*.json` (Q6 A, Q8 A) | 2026-12-25 |

Phase 4, refunds and cancelling a paid order. No samples: decided while Adel was away, for his review
(`docs/decisions.md`, "Decided while Adel was away").

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Casamia order panel | "Refund" and its form, the refunds' list ("On its way", "Sent", "To send", "Failed"), "Try again", "Record as sent", "Cancel order" and "Accept and cancel" with what Casamia keeps | Code | English, as the rest of the admin. The refunds themselves are made in the admin | 2026-12-25 |
| Order page | "Refund · {way}", "Sent", "On its way", "Refunded", "Kept by Casamia" | Code | In `messages/*.json`, `order`. Paymob's reason for a failed refund is never shown | 2026-12-25 |
| Emails | "Refund" (customer), "Order cancelled"'s money ("You paid", "Kept by Casamia", "Comes back to you" and how long it takes), "Money to refund"'s line for a refund that failed, and "Check a refund" (team) | Code | In `apps/backend/src/emails/messages/*.json` | 2026-12-25 |

## Feature 005: the back office

Answers for staff accounts, stages, deliveries, consultations, the homepage's content, returns and
reports (`specs/005-back-office/`), added as each phase builds them. Where Adel has not picked from
samples, the choice was made while they were away, for their review (`docs/decisions.md`, "Decided
while Adel was away").

Phase 1, staff accounts.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Team page | The people, their roles and whether they can sign in | Admin | The Owner's page only | 2026-12-26 |
| Team page | Its texts, the three roles' names and what each may do | Code | English, as the rest of the admin. A role's rights are one list in the code, tested address by address | 2026-12-26 |
| Casamia order panel | "Refund: the owner does this", "Remove: the owner does this", "Cancel order: the owner does this" | Code | What Sales sees in place of the button | 2026-12-26 |
| Emails | "You're invited to Casamia's back office" and "Choose a new password" | Code | In `apps/backend/src/emails/messages/team.json`, in English | 2026-12-26 |

Phase 2, stages.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Casamia order panel, Workshop page, Orders by stage | Each order's stage | Admin | Sales and the Owner move any order; the Workshop only through making | 2026-12-26 |
| Casamia order panel, Workshop page | The due day | Worked out | The day the order was placed plus the longest lead time of its pieces, which is a field on each product | 2026-12-26 |
| Back office | The stages' names, the buttons, the questions and the messages | Code | English, as the rest of the admin | 2026-12-26 |
| Order page | The steps' names: Placed, In production, Ready, Delivered, Cancelled | Code | `messages/*.json`, both languages | 2026-12-26 |
| Checkout and order page | "Your pieces arrive together…" and "Made to order" without a number of weeks | Code | `messages/*.json`, both languages | 2026-12-26 |
| Emails | "We are making your order" and "Your order is ready" | Code | `apps/backend/src/emails/messages/{en,ar}.json` | 2026-12-26 |

Phase 3, deliveries.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Casamia order panel | The delivery day, hours, who delivers, the courier's name and link, the driver's note | Admin | Sales and the Owner, on each order. The customer sees all but the note | 2026-12-26 |
| Casamia order panel, Deliveries page, printed day | Their texts | Code | English, as the rest of the admin | 2026-12-26 |
| Order page | "Delivery" with its day and hours, "… brings it.", "Follow your parcel" | Code | `messages/*.json`, both languages | 2026-12-26 |
| Emails | "Your order … comes on …", "Your delivery day has changed", and the day in "Your order is ready" | Code | `apps/backend/src/emails/messages/{en,ar}.json` | 2026-12-26 |

Phase 6, returns.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Casamia order panel, Returns page | Each return: its pieces, why, what the team answered, how the pieces came back, what was refunded | Admin | Sales and the Owner; the refund is the Owner's | 2026-12-27 |
| Product page and checkout | "Within 14 days, unused" or "Made for you: only if something is wrong with it" | Worked out | From the stock and whether the piece is made to order, both kept on the product. The words are in `messages/*.json`, both languages | 2026-12-27 |
| Order page and "Ask to return" | Their texts: the days, the three reasons, how the pieces come back, what is given back, where a return stands | Code | `messages/*.json`, `order.returns` and `order.return`, both languages | 2026-12-27 |
| Returns | The 14 and 30 days, and the 7 days a refund is due in | Code | `apps/backend/src/lib/return-rules.ts`. They follow the law and the returns policy, so a change is a decision, not a setting | 2026-12-27 |
| Returns | What the trip to collect costs | Admin | The governorate's fee in "Delivery fees", as it is on the day of the request | 2026-12-27 |
| Emails | "Your return for order … is accepted", "About your return for order …" (customer), a return asked for and one to refund (team) | Code | `apps/backend/src/emails/messages/{en,ar,team}.json` | 2026-12-27 |
| Back office | The returns' names, buttons, questions and messages | Code | English, as the rest of the admin | 2026-12-27 |

Phase 5, homepage content. The items marked "Admin" in the first table of this file for the hero, the
top bar, the sale banner, the header's and footer's links, WhatsApp and Instagram, the newsletter line,
the payment logos, the made-to-measure banner, the designer spread and the showroom are edited on the
"Homepage content" page, since this phase.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Homepage content page | The twelve parts: Top bar, Links in the menu, Opening photos, Sale, Made to measure, Designer, Showroom, More links, Help links, WhatsApp and Instagram, Newsletter line, Payment logos | Admin | The Owner's page only. The site shows a change within 5 minutes | 2026-12-26 |
| Homepage content page | Each photo's description in both languages, and the point that stays in view | Admin | Beside the photo | 2026-12-26 |
| Homepage content page | Its texts, hints and messages, and the names of the parts | Code | English, as the rest of the admin | 2026-12-26 |
| Homepage content page | The smallest size of each photo, and 10 MB at most | Code | In `packages/site-content/src/parts.ts` and the photo's route | 2026-12-26 |
| Homepage | The words and photos a new shop starts with | Code | In `packages/site-content/src/start.ts`; they also show if the shop starts while the back office is down, without the sale | 2026-12-26 |
| Homepage | The placeholder reviews | Code | Until the first review is switched on in the Reviews page (feature 002) | 2026-12-26 |

Phase 4, consultations.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Consultations page | The bookings: day, time, place, address or video link, note for the team, where each stands | Admin | The Owner's and Sales' page | 2026-12-26 |
| Casamia settings | "Consultations at the same time" | Admin | The Owner only. 1 to 20; empty: 1. How many confirmed close a time | 2026-12-26 |
| Booking drawer | Which days and times are full | Admin | Follows from the confirmed consultations and the number above | 2026-12-26 |
| Booking drawer | The days offered (14 from tomorrow, Fridays too) and the five times | Code | In the backend (`apps/backend/src/lib/consultation-times.ts`), no longer in the storefront | 2026-12-26 |
| Booking drawer | Its new messages: days loading or not loaded, crossed out ones, all full, just taken, no longer offered, sending, didn't go through, too many requests, and the ready WhatsApp messages | Code | Both languages, `apps/storefront/src/messages/` | 2026-12-26 |
| Booking drawer | The WhatsApp number it offers | Admin | The site's own number, as in the footer | 2026-12-26 |
| Consultations page | Its texts, the names of the places and of where one stands | Code | English, as the rest of the admin | 2026-12-26 |
| Emails | To the visitor: request received, confirmed, changed, cancelled | Code | Both languages, `apps/backend/src/emails/messages/` | 2026-12-26 |
| Emails | To the team: "New consultation" | Code | English, to the address for orders | 2026-12-26 |
| Booking drawer | "Egypt time", under the times | Code | Both languages | 2026-12-26 |
| Emails | The number that "WhatsApp" opens in the visitor's consultation emails | Admin | The site's own number, in Homepage content, "WhatsApp and Instagram"; without one the word is not a link | 2026-12-26 |
| Emails | "Egypt time" beside the time, and the words that open the shop ("book again on our site") | Code | Both languages, `apps/backend/src/emails/messages/` | 2026-12-26 |
| Consultations page | What it says when someone else changed one meanwhile, or when one is not in the list any more | Code | English, as the rest of the admin | 2026-12-26 |
| WhatsApp | The ready confirmation message | Code | In the visitor's language; the team can change it in WhatsApp before sending | 2026-12-26 |

Phase 7, reports.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Reports page and its file | Every figure | Worked out | From the orders, payments and refunds, each time the page opens; nothing is stored | 2026-12-26 |
| Reports page | The days | Chosen on the page | This month, last month, or any two days; kept in the page's address, not saved | 2026-12-26 |
| Reports page and its file | The texts, the names of the ways of paying, the file's columns and its name | Code | English, as the rest of the admin | 2026-12-26 |
| Reports page | Ten best sellers, and the first 20 orders still to pay before "Show all" | Code | The file has every order still to pay | 2026-12-26 |

## Feature 006: launch prep

Phase 1, the policy and help pages. Adel was away: recommended choices, for their review.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Pages page | The nine pages: title, and parts with a heading and a text, added, moved and removed | Admin | The Owner's page only. Both languages. The site shows a change within 5 minutes | 2027-01-01 |
| Pages page | Seller's details: legal name, address, phone, email, commercial register number, tax card number | Admin | Each may be empty; then it is not shown | 2027-01-01 |
| Pages page | Its texts, hints and messages | Code | English, as the rest of the admin | 2027-01-01 |
| Help and policy pages | The words they start with, and the day of them | Code | In `packages/site-content/src/pages-start.ts`, until the owner first saves a page. If the shop starts while the back office is down, the pages show the site's "try again" page instead: a policy is never shown in old words | 2027-01-01 |
| Help and policy pages | Their addresses, and which there are | Code | In `packages/site-content/src/pages.ts` | 2027-01-01 |
| Help and policy pages | "Last changed …" | Worked out | The day of the last save, in Egypt | 2027-01-01 |
| Help and policy pages | "More help", "Questions?", "The seller", the names of its details, the fees table's words | Code | Both languages, `apps/storefront/src/messages/` | 2027-01-01 |
| Delivery page | The fee of each governorate | Admin | Delivery fees (feature 003), as checkout charges them | 2027-01-01 |
| Footer | The Help links: Returns and Warranty are new | Admin | Homepage content, "Help links" | 2027-01-01 |
| Product page, order's page | "Returns policy" and its link | Code | Both languages | 2027-01-01 |

Phase 2, an order states its terms.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Checkout | "By placing your order you agree to …" and its two links | Code | Both languages, `apps/storefront/src/messages/` | 2027-01-01 |
| "Order placed" email | "Good to know": its sentences, with the 7 working days and the 2 years | Code | Both languages, `apps/backend/src/emails/messages/`. A test holds them to the words Terms and Warranty start with; the days of a return come from the return rules | 2027-01-01 |
| "Order placed" email | "The seller" | Admin | Pages, "Seller's details"; an empty one is left out | 2027-01-01 |
| "Casamia order" panel | "Agreed to", and the words it opens | Worked out | The wording of the six pages the order was placed under, kept for good | 2027-01-01 |

Phase 3, measuring only with permission.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Cookie notice | Its words, its buttons and its two switches | Code | Both languages, `apps/storefront/src/messages/`, `cookies`. A change of what is asked raises `ASKED` in `src/lib/measure/consent.ts`, and everyone is asked again | 2027-01-01 |
| Footer, Privacy page | "Cookie choices" | Code | Shows while an account is set up | 2027-01-01 |
| Measuring | The numbers of Google Analytics and Meta Pixel | Code | Settings of the server, `deploy/.env` | 2027-01-01 |

Phase 4, found and shared.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Shared links, search engines | A page's title, line and photo | Worked out | From the page itself: the piece, the category, the collection, the look, the nine pages | 2027-01-01 |
| Shared links, search engines | The site's own line, and the lines of Shop, Sale and Looks | Code | Both languages, `apps/storefront/src/messages/`, `meta`, `shop` and `looks` | 2027-01-01 |
| Search engines | The shop's phone, email, Instagram, showroom | Admin | Seller's details and Homepage content; what is empty is left out | 2027-01-01 |

Phase 5, opening the shop.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| The server's commands | What `launch-check.sh`, `clear-trial.sh` and `move-photos.sh` say | Code | English, for whoever has the server. No button in the back office: one that deletes every order should not exist in an open shop | 2027-01-01 |
| The old addresses after the move | `OLD_SITE_HOST`, `OLD_BACKEND_HOST` | Code | Settings of the server, `deploy/.env` | 2027-01-01 |

Phase 6, a person's data.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| The server's commands | What `person.sh` says, and the names in a person's copy | Code | English, for whoever has the server; the values are as the shop keeps them | 2027-01-01 |
| An erased person | "Erased customer" on their orders, "A customer" / "عميل" on their reviews | Code | In `apps/backend/src/lib/person/erase.ts` | 2027-01-01 |
