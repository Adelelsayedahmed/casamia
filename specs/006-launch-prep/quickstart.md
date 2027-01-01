# Quickstart: checking launch prep (feature 006)

Prerequisites: the dev containers, the backend on :9000 and the built site on :3200 (`README.md`). On staging only
after Adel's word.

## Phase 1, pages
1. `/en` and `/ar`: open each footer Help link, Privacy and Terms. Each has its title, day and parts; none is "coming
   soon".
2. `/en/help/delivery`: the fees are those of **Delivery fees** in the back office.
3. Back office → **Pages** → Returns: change one sentence in both languages, save; the site shows it within 5
   minutes with today's date. Empty the Arabic of a part and save: it says which.
4. **Seller's details**: type them; Terms shows them. Empty one; its line goes.
5. Sign in as Sales: no "Pages" in the menu, and `/app/pages` is refused.

## Phase 2, the order's terms
Place a cash order in each language. The line is above the button; its links open without losing the form. The email
in Mailpit ends with "Good to know" and the seller. The order's panel shows the days of the terms; change the Terms
page, and the panel still opens the old words.

## Phase 3, measuring
Start the site with `GA_MEASUREMENT_ID=G-TEST12345 META_PIXEL_ID=1234567890`. With the browser's network list open:
1. First visit: the notice; nothing to google or facebook. Decline: still nothing; gone after a reload.
2. Footer → Cookie choices → measuring on: requests to Google only. Place an order: one `purchase`; open the order's
   page again: none, and nothing from that page.
3. Cookie choices → off: no more requests, and the `_ga` cookies are gone.
4. Without the two settings: no notice, no footer link.

## Phase 4, found and shared
View the source of a piece's page in Arabic: `og:image` opens a photo under 300 KB, and the data holds the price on
the page. Paste it in Google's Rich Results test once the site has a public address.

## Phase 5, opening
On a copy of the database: `launch-check` lists the planted faults; `clear-trial` shows its counts, does nothing on
another word, clears on the right one; the back office still has the real pieces and the team. `move-photos` from one
address to another; the homepage and a piece show their photos. Start the stack with `OLD_SITE_HOST`: an old address
leads to the new one.

## Phase 6, a person's data
Make a customer with an account, two orders, a booking, a review and a sign-up. `person copy`: one file with all of
it. `person erase` while an order is open: refused. Deliver it and erase: their email, mobile and name are nowhere in
a dump of the database; the reports show the same totals.

## Phase 7, the whole shop
The speed and accessibility checks list every kind of page. Order with the keyboard only. Open the sheet of words and
the list of photos.
