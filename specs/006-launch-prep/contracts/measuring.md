# Contract: permission and measuring (US4)

## Settings (storefront)

`GA_MEASUREMENT_ID` (`G-` and letters or digits) and `META_PIXEL_ID` (digits), each empty for "not used". A wrong
one stops the container's start, naming it. With both empty there is no notice, no footer link and no code loaded.

## The notice

At the foot of the screen, above the page, not over its middle; the page behind it stays usable. A region with a
name, not a dialog; it comes first in the order of Tab after "Skip to content". Words: what is asked, by whom, a
link to Privacy. Three buttons: **Accept**, **Decline**, same size and look, and **Choose**.

"Choose" shows a switch for each that is set up: "Measure visits (Google Analytics)" and "Show our adverts
(Meta)", both off at first and as chosen later, and "Save". "Cookie choices" in the footer, beside Privacy, opens it
again.

No notice without script, nor on a page for one customer until they are on a public one.

## The cookie

D47. Read before anything is drawn in the browser, so the notice never flashes for someone who chose.

## What is sent

Only through `src/lib/measure/`, and only after a yes to that service.

| When | Google (`gtag event`) | Meta (`fbq track`) |
|---|---|---|
| a public page opens | `page_view` | `PageView` |
| a piece's page opens | `view_item` | `ViewContent` |
| added to the bag | `add_to_cart` | `AddToCart` |
| checkout opens | `begin_checkout` | `InitiateCheckout` |
| an order is placed | `purchase`, `transaction_id` = order number | `Purchase`, `eventID` = order number |
| a consultation is sent | `generate_lead` | `Lead` |
| newsletter sign-up | `sign_up` | `Subscribe` |
| a search | `search` (the words) | `Search` |

Pieces go as `item_id` (the web address), `item_name`, `price`, `quantity`; money as whole pounds with
`currency: "EGP"`. A search that looks like an email or a number of 7 digits or more is sent without its words.

`page_location` is the site's address, the path and only these from the query: `utm_*`, `gclid`, `fbclid`,
`gbraid`, `wbraid`. `page_referrer` is another site's address without its path, or a public page of ours.

## Where nothing is sent

`/account…`, `/orders/…`, `/pay/…`, `/newsletter/…`: no event, Google's switch off, and
`Referrer-Policy: no-referrer` on the page. `/checkout/paying` drops its query once read.

## Taking it back

The switch goes off at once; `_ga`, `_ga_*`, `_gcl_*`, `_fbp` and `_fbc` are removed for the host and its parent;
the page's loaded scripts stay silent until it is opened again, and are then not loaded.
