# Contract: found and shared (US5)

| Page | Title and description | Preview photo | Data for search engines |
|---|---|---|---|
| Home | the shop's | the hero's first | `FurnitureStore`: name, address of the site, logo picture, phone, email, showroom address and hours, return policy; `WebSite` |
| Shop, Sale, Looks, Search | their own | the hero's first | `BreadcrumbList` (not Search) |
| Category, collection | its name; its caption | its photo | `BreadcrumbList` |
| Piece | its name; the first 160 characters of its description, or its material line | its first photo | `Product` with `shippingDetails` and `hasMerchantReturnPolicy`; `BreadcrumbList` |
| Nine pages | their title; their first paragraph, 160 characters | the hero's first | `BreadcrumbList` |

- `og:title`, `og:description`, `og:image` (with width, height and alt), `og:url`, `og:locale`
  (`en_US`, `ar_EG`) with the other as alternate, `og:type`, `og:site_name`, and `twitter:card`
  `summary_large_image`.
- The photo's address is the site's image service at 1200 px, quality 75.
- `shippingDetails`: EG, `shippingRate.maxValue` = the highest fee; left out while no fee is set. Transit time is
  not given: the day is agreed on the phone.
- `hasMerchantReturnPolicy`: for a piece sold from stock, `MerchantReturnFiniteReturnWindow`, 14 days, by the
  customer's cost; made to order, `MerchantReturnNotPermitted`, which in Google's words is a return without a
  fault. Both point to `/help/returns`.
- `Offer.itemCondition` is new. No rating is given to search engines: reviews have no stars (Adel, 19 Dec 2026).
- Private pages keep `noindex`; "coming soon" and Search get it too (Search already).
- Nothing changes in `robots.txt`.
