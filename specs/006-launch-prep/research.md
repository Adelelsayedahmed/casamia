# Research: Launch prep (feature 006)

Phase 0 of `/speckit-plan`, 2027-01-01. Each entry: what was chosen, why, and what else was looked at.

## R1. The pages are parts of the content the shop already keeps

- **Decision**: the nine pages and the seller's details are ten more parts of `site_content` (005, D41),
  with rules, starting words, versions, "changed meanwhile" and who saved them as the homepage has. The
  back office gets a second page, "Pages", with the same editor. The storefront reads them from a route of
  their own, `GET /store/site-pages`, with a saved copy of its own.
- **Rationale**: everything FR-003 and FR-004 ask for exists and is tested. A separate route keeps about
  60 KB of policy text out of every homepage visit's read.
- **Alternatives**: in the code (every change of the lawyer's is a release; refused in the spec); a CMS (a
  new service, constitution VI).

## R2. How a page's words are written

- **Decision**: a page is a title and a list of parts, each a heading and a text, in both languages. In a
  text an empty line starts a paragraph, lines starting with "- " make a list, and `[words](/help/returns)`
  makes a link. One small reader in `packages/site-content` turns it into paragraphs, lists and links, for
  the site, the email and the back office. Nothing else is read as markup, and no HTML is ever taken.
- **Rationale**: the owner pastes the lawyer's words and they look right. A text that is never HTML can
  carry nothing harmful into the site.
- **Alternatives**: a rich text editor (a large new dependency in Medusa's admin, and HTML to clean); full
  Markdown (a parser to add, and headings or tables that would break the design).

## R3. Keeping the wording a customer agreed to

- **Decision**: when an order is placed, the terms of that moment, and the pages the terms say are part of
  them, are kept in `site_content_version` (D45), and the order keeps their ids (D46).
- **Rationale**: a day alone proves nothing once the words have changed. Kept with the order, not with the
  save of a page, the words the site starts with are covered too, and wordings nobody ordered under are not.
- **Alternatives**: the full text on each order (about 10 KB an order, the same words again and again); the
  git history (the words are not in the code any more).

## R4. What the consumer law asks at the order

Read in Andersen Egypt's English translation of [Law 181 of 2018](https://eg.andersen.com/wp-content/uploads/2025/07/Law-No.-181-of-2018.pdf),
1 Jan 2027. The Arabic text rules, and the lawyer confirms.

| Article | What it says                                                                                                                                                                 | What the shop does                                                                                    |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 5       | Documents are in Arabic and carry the seller's identity; another language may stand beside it                                                                                | Every page exists in Arabic. Whether an English email needs its Arabic beside it: the lawyer          |
| 21      | 30 days to return a faulty piece, at no cost                                                                                                                                 | Built in 005; on the Returns page                                                                     |
| 22      | At least 2 years' guarantee on durable goods against making faults, from delivery or installation                                                                            | The Warranty page: 2 years for furniture and mattresses                                               |
| 37      | Before the contract: the seller's name, address, phone, email, commercial register and tax card numbers; the price with everything; the guarantee; delivery; how to withdraw | The seller's details (D44) on Terms; the rest is on the product page, checkout and the pages          |
| 38      | The buyer can correct or change the order within 7 working days; a written notice at once with the same details and all the terms, which can be kept                         | The Terms page and the email say so; the email carries the details, the days, the guarantee and links |
| 40      | 14 days to withdraw; money back within 7 days; the buyer pays the return unless the contract says otherwise; 30 days to deliver when nothing else was agreed                 | Built in 005; the time to make is on the piece, in checkout and in the email                          |
| 41      | No withdrawal for goods "made to the consumer's order or according to specifications they provided"                                                                          | The rule Adel chose; the lawyer confirms it for standard sizes                                        |

The change within 7 working days is stated as the law has it. What a change costs once production has
started is on the lawyer's list, next to the 30% of the cancellation policy.

## R5. What the data law asks

Law 151 of 2020 and its regulations (Decree 816 of 2025), fully in force since 1 November 2026
([A&O Shearman](https://www.aoshearman.com/en/insights/ao-shearman-on-data/egypt-personal-data-protection-law-grace-period-ends-and-full-compliance-is-required),
[CMS](https://cms.law/en/are/legal-updates/egypt-s-pdpl-executive-regulations-issued-one-year-compliance-countdown-begins),
[Clyde & Co](https://www.clydeco.com/en/insights/2026/01/egypt-regulatory-update-on-data-privacy)):

- consent must be explicit, informed, separate for each purpose, freely given and as easy to take back, so
  there are two switches, both off, "Decline" beside "Accept", and a link in the footer;
- a notice in Arabic says who, why, on what ground, how long, who receives it and the rights (FR-036);
- a person's request is answered in 6 working days (FR-034, FR-035);
- licences for keeping data, for marketing emails and for data stored abroad, and a data protection officer:
  the lawyer says which apply. Nothing in the code depends on the answer.

None of these sources speaks of cookies, so the stricter European practice is followed: no tag before a yes,
and refusing as easy as accepting.

## R6. Google Analytics and Meta Pixel in the browser

- **Decision**: Google's "basic" consent mode: its script is added to the page only after a yes
  ([Google](https://developers.google.com/tag-platform/security/concepts/consent-mode)), once the page is idle.
  Meta's script is not used: each event is one image asked of Meta. Meta documents the image, with its event and its
  values, for a page without the script, once a page
  ([Meta](https://developers.facebook.com/documentation/meta-pixel/advanced)); more than one a page, and the words for
  the address and the order's number, are as the script itself sends them. So it is tried with a real pixel before the
  opening (`deploy/README.md`). Each event is sent by one small
  module of ours, `lib/measure/`, which also keeps them quiet:
  - Google's off switch, `window["ga-disable-<id>"]`, is a live answer: off without a yes, and on every page but
    the public ones. So nothing Google does by itself is taken there;
  - `page_location` and `page_referrer` are always given by us: path and campaign words only;
  - everything Meta hears is written by us, its two cookies (`_fbp`, `_fbc`) too, in the form it documents
    ([Meta](https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/fbp-and-fbc));
  - the pages for one customer send `Referrer-Policy: no-referrer`, so the next page cannot know them;
  - the paying page takes Paymob's words off its address before anything is counted.
- **Rationale**: the order's private address is its key (003, D17). It must not reach anyone. Meta's script was
  tried on 1 Jan 2027 with its requests stopped: it reads the address when it sends, not when it is told, so an
  order counted just before its page opened went out with that page's private address. With Google's, the same
  trial showed that leaving as soon as its script has loaded loses the order, and that its `event_callback` does
  not: so the order's page waits for that.
- **Alternatives**: Google Tag Manager (anyone with its password can add any script to checkout); sending
  from the server (loses which advert brought the visit, and the spec keeps it out); a consent service
  (paid, another script before consent).

## R7. Where a purchase is counted

- **Decision**: in the browser, when the shop answers that the order is placed: on checkout for cash on
  delivery, on the paying page for an online payment; then the order's page opens. Google gets the order
  number as `transaction_id` and Meta as `eid`, which both use to drop a repeat.
- **Rationale**: these two addresses hold nothing private, and each happens once. The order's page can then
  stay silent.
- **Alternatives**: on the order's page with a "counted" mark (its address is private, and another device
  would count again).

## R8. What search engines and shared links read

- **Decision**: schema.org data as Google documents it: the shop (`OnlineStore` with its contact and return
  rules, and `FurnitureStore` for the showroom) on the homepage, `BreadcrumbList` on category, collection and product pages, and on a
  piece's offer `shippingDetails` (the highest fee, as Google allows "at most") and `hasMerchantReturnPolicy`
  ([return policy](https://developers.google.com/search/docs/appearance/structured-data/return-policy),
  [shipping](https://developers.google.com/search/docs/appearance/structured-data/shipping-policy)).
- The preview photo is the page's own photo through the site's image service at 1200 px wide, as JPEG for a
  reader that asks for nothing newer (a photo saved as PNG stays one). WhatsApp wants under 600 KB, and 300 KB is the safe side
  ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/)).
- **Alternatives**: pictures drawn with the name on them (Next's tool does not shape Arabic well, and the
  photo says more).

## R9. The commands of the opening

- **Decision**: scripts in the backend image, run as the seed is (`medusa exec`), each behind one short shell
  script in `deploy/` that passes the server's settings it needs and makes the backup first:
  `launch-check.sh`, `clear-trial.sh`, `move-photos.sh`, `person.sh`.
- Clearing and erasing are each **one database transaction** over named tables, not a chain of Medusa
  workflows: all or nothing (FR-030) across twenty modules is only possible there. A test reads the
  database's own list of tables and fails when one is in no list, so a table added later must be placed.
- **Alternatives**: an empty database at opening (the owner would enter 100 pieces twice, and Medusa's export
  leaves out Casamia's own fields); buttons in the back office (a button that deletes every order should not
  exist in a live shop).

## R10. Moving to the domain

- **Decision**: the same server and database; `SITE_HOST` and `BACKEND_HOST` change in `deploy/.env`.
  `OLD_SITE_HOST` and `OLD_BACKEND_HOST` keep the old names: the first redirects each page for good, the second
  still answers, so a payment notice or an email on its way arrives.
- Photos are saved with their full address, so `move-photos.sh` changes every one in one transaction, in every
  text column that holds it (`deploy/README.md` names only `category_image` today; products, looks, fabrics,
  the homepage and orders hold them too).

## R11. Speed and accessibility of the whole shop

- **Decision**: the existing Playwright checks are given one list of every kind of public page, used by the
  speed check, axe and a 200% text check, and a test that fails when a route is in no list. Axe's own rules for
  WCAG 2.2 AA; "no serious problem" is its serious and critical ones, as in 001 to 005.
- The one accepted gap stays: the top bar's lines move with no pause (Adel, 12 Dec 2026, review C2).
