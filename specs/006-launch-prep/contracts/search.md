# Contract: found and shared (US5)

| Page | Title and description | Preview photo | Data for search engines |
|---|---|---|---|
| Home | the shop's | the hero's first | `OnlineStore`: name, address of the site, logo picture, phone, email, Instagram, return policy; `FurnitureStore` once the showroom has an address: it, its hours, its contact; `WebSite` |
| Shop, Sale | their own | the hero's first | `BreadcrumbList` |
| Looks | its own | the first look's | `BreadcrumbList` |
| Search, "coming soon" | their own | the hero's first | none; `noindex` |
| Category | its name; its caption | its photo, or its first room's | `BreadcrumbList`, with the groups above it |
| Collection | its name; a line | its photo | `BreadcrumbList` |
| Piece | its name; its description, or its material line | its first photo | `Product` with `shippingDetails` and `hasMerchantReturnPolicy`; `BreadcrumbList`, with its category |
| Nine pages | their title; their first paragraph | the hero's first | `BreadcrumbList` |

- A description is at most 155 characters, cut between two words. A page without a photo has the hero's first.
- `og:title`, `og:description`, `og:image` (with its alt), `og:url`, `og:locale` (`en_US`, `ar_EG`) with the
  other as alternate, `og:type`, `og:site_name`, and `twitter:card` `summary_large_image`.
- The photo's address is the site's image service at 1200 px, quality 75. Its width and height are not given: the
  shop does not keep them, and a wrong one is worse than none.
- A breadcrumb starts at the homepage: Google asks for two steps at least.
- `shippingDetails`: EG, `shippingRate.maxValue` = the highest fee; left out while no fee is set. Of the time, only how
  long a piece made to order takes, when it is known (`handlingTime`, at most that many days): the day of delivery is
  agreed on the phone.
- `hasMerchantReturnPolicy`: for a piece sold from stock, `MerchantReturnFiniteReturnWindow`, 14 days, at the
  customer's cost; made to order, `MerchantReturnNotPermitted`, as it comes back only with a fault, which Google has
  no word for. Both point to `/help/returns`.
- The showroom's hours are the owner's own words (`openingHours`), not a timetable.
- `Offer.itemCondition` is new. No rating is given to search engines: reviews have no stars (Adel, 19 Dec 2026).
- Private pages keep `noindex`; "coming soon" and Search have it too.
- Nothing changes in `robots.txt`, and the sitemaps hold the nine pages since phase 1.
