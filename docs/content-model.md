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
| Picked for you | Which products | Admin | | 2026-12-05 |
| Category sections (Rooms, Storage, Textiles & Decor; Mattresses banner and For the table if kept) | Which categories (groups and rooms) and collections exist, their order, photo, EN/AR name, visibility | Admin | Adel can add new groups, rooms and collections; nothing hard-coded. Starting structure in `docs/decisions.md`, final pick from design samples | 2026-12-05 |
| Navigation and footer | Category (group and room) and collection links, including the header's group words | Admin | Follow the admin's categories | 2026-12-05 |
| Reviews | Which approved reviews show on the homepage | Admin | Placeholders until the reviews module exists | 2026-12-05 |
| Header | Made to measure, Showroom and Sale (words and links, after the category words) | Admin | Rename, reorder, add or remove; EN/AR | 2026-12-05 |
| Header | Wordmark, Search, Account, Bag, language switch | Code | | 2026-12-05 |
| Footer | Help links (Delivery, Payment & deposits, Made-to-measure orders, Care) | Admin | Rename, reorder, add or remove; EN/AR | 2026-12-05 |
| Footer | Links after the groups in the More column (Made to measure, Sale; the column was "Shop" until 11 Dec 2026) | Admin | Follows the header links answer | 2026-12-05 |
| Footer and WhatsApp button | WhatsApp number, Instagram account | Admin | Empty hides the button or link. Was a server setting in the plan | 2026-12-05 |
| Footer | Contact column's Showroom link and العربية switch | Code | | 2026-12-05 |
| Footer | Newsletter line ("New pieces and fabrics, once a month.") | Admin | EN/AR | 2026-12-05 |
| Footer | Newsletter heading, Subscribe button, thank-you and error messages | Code | | 2026-12-05 |
| Footer | Payment badges (Visa, Mastercard, meeza, Apple Pay, valU) | Admin | Each switched on or off | 2026-12-05 |
| Footer | "© <year> Casamia" (year updates itself), Privacy · Terms | Code | | 2026-12-05 |
| Layout | Section order and design | Code | | 2026-12-05 |
| Hero | Two-line serif line ("Made by hand, / for the way you live.") | Admin | EN/AR, with the slides | 2026-12-06 |
| Homepage sections | Headings (Rooms, Storage, For the table, Textiles & Decor, Picked for you) and head-row links ("All {group}", Shop all, View all) | Code | In `messages/*.json`. The group's name in "All {group}" is the admin's, as written: "All Furniture" (Adel, 11 Dec 2026) | 2026-12-06 |
| Mattresses banner | Photo, line, link | Admin, from the category | The category marked `mattress_banner` (data-model D3) gives its photo, its caption as the line, and the link; "Shop {name}" is in code, with the name as the admin writes it ("Shop Mattresses"). The photo is cropped at its centre, so a new photo needs no setting (Adel, 11 Dec 2026) | 2026-12-06 |
| Homepage sections | Slide counters (01 / 04), "Until {date}" wording, "{n} pieces" | Code | Formats in `messages/*.json`; the values come from the content | 2026-12-06 |
| Hero and sale banner | The pause button's names for screen readers ("Pause slideshow", "Play slideshow") | Code | In `messages/*.json`, like the Search and Account buttons | 2026-12-11 |
| Made-to-measure banner | Photo, line ("Made to measure, designed with you.") | Admin | EN/AR | 2026-12-11 |
| Designer spread | Photo, quote, who says it ("Head of Design, Casamia"), text | Admin | EN/AR | 2026-12-11 |
| Designer spread | "Book a free consultation" button | Code | In `messages/*.json` | 2026-12-11 |
| Booking drawer | All its words, the three place photos, the days (12, no Fridays) and times | Code | The admin calendar comes with consultation bookings (feature 005) | 2026-12-11 |
| Booking drawer | The countries in the mobile's country code list and their order | Code | The short list is in `src/lib/phone.ts`; "Other countries" (`messages/*.json`) loads every other country on demand, by name, with codes from `libphonenumber-js`; the names are the browser's, in English and Arabic | 2026-12-12 |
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
