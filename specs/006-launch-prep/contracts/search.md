# Contract: found and shared (US5)

| Page                  | Title and description                           | Preview photo                                                                    | Data for search engines                                                                                                                                                                  |
| --------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home                  | the shop's                                      | the hero's first                                                                 | `OnlineStore`: name, address of the site, logo picture, phone, email, Instagram, return policy; `FurnitureStore` once the showroom has an address: it, its hours, its contact; `WebSite` |
| Shop                  | its own                                         | the hero's first                                                                 | `BreadcrumbList`                                                                                                                                                                         |
| Sale                  | its own                                         | the sale banner's first while it shows, as the page opens; else the hero's first | `BreadcrumbList`                                                                                                                                                                         |
| Looks                 | its own                                         | the first look's                                                                 | `BreadcrumbList`                                                                                                                                                                         |
| Search, "coming soon" | their own title, the site's line                | the hero's first                                                                 | none; `noindex`                                                                                                                                                                          |
| Category              | its name; its caption                           | its photo, or its first room's                                                   | `BreadcrumbList`, with the groups above it                                                                                                                                               |
| Collection            | its name; a line                                | its photo                                                                        | `BreadcrumbList`                                                                                                                                                                         |
| Piece                 | its name; its description, or its material line | its first photo                                                                  | `Product` with `shippingDetails` and `hasMerchantReturnPolicy`; `BreadcrumbList`, with its category                                                                                      |
| Nine pages            | their title; their first paragraph              | the hero's first                                                                 | `BreadcrumbList`                                                                                                                                                                         |

- A description is at most 155 characters, cut between two words (one longer word is cut where it must be). A page without a photo has the hero's first.
- `og:title`, `og:description`, `og:image` (with its alt), `og:url`, `og:locale` (`en_US`, `ar_AR`, the only Arabic Facebook has) with the
  other as alternate, `og:type`, `og:site_name`, and `twitter:card` `summary_large_image`.
- The photo's address is the site's image service at 1200 px, quality 75. Its width and height are not given: the
  shop does not keep them, and a wrong one is worse than none. The cost: on Facebook the very first person to share a
  page may see no photo, so the steps of the opening read the main pages once in its Sharing Debugger.
- It is a JPEG for a photo saved as JPEG or WebP. A PNG stays a PNG, which can be over WhatsApp's 600 KB: the shop's
  photos are to be saved as JPEG, and the launch check names those that are not.
- The store and the site have one name ("Casamia", and "كازاميا" beside it) and one address, the domain's own, on both
  languages' homepages: Google shows one name per domain and takes none for a page under it. The showroom has its name
  and address in the page's language.
- A phone typed without its country's code goes out with +20.
- An offer's `url` has `?v=` when the address names another choice than the piece's first, as its price is that one's.
- A breadcrumb starts at the homepage: Google asks for two steps at least.
- `shippingDetails`: EG, `shippingRate.maxValue` = the highest fee; left out while no fee is set. Of the time, only how
  long a piece made to order takes, when it is known (`handlingTime`: for 6 weeks, 35 to 42 days; for "less than a week", up to 7): the day of delivery is agreed on
  the phone. For a piece ready to ship Google therefore has no `deliveryTime`, without which it may not show the fee,
  and its test may say so. Within how many days a ready piece is delivered is a question for Adel.
- `hasMerchantReturnPolicy`: for a piece sold from stock, `MerchantReturnFiniteReturnWindow`, 14 days, with
  no method or fee (we collect it for the governorate's delivery fee, or it is brought to the showroom for nothing); made to order, `MerchantReturnNotPermitted`, as it comes back only with a fault, which Google has
  no word for. Both point to `/help/returns`.
- The showroom's hours are the owner's own words (`openingHours`), not a timetable.
- `Offer.itemCondition` is new. No rating is given to search engines: reviews have no stars (Adel, 19 Dec 2026).
- Private pages keep `noindex`; "coming soon" and Search have it too.
- Nothing changes in `robots.txt`, and the sitemaps hold the nine pages since phase 1.
