# Contract: permission and measuring (US4)

## Settings (storefront)

`GA_MEASUREMENT_ID` (`G-` and capital letters or digits) and `META_PIXEL_ID` (digits), each empty for "not used". A wrong
one stops the container's start, naming it. With both empty there is no notice, no footer link and no code loaded.

## The notice

At the foot of the screen, above the page, not over its middle; the page behind it stays usable. A region with a
name, not a dialog; it comes first in the order of Tab after "Skip to content". Words: what is asked, by whom, a
link to Privacy. Three buttons: **Accept**, **Decline**, same size and look, and **Choose**.

"Choose" shows a switch for each that is set up: "Measure visits (Google Analytics)" and "Show our adverts
(Meta)", both off at first and as chosen later, and "Save". "Cookie choices" in the footer, beside Privacy, opens it
again; Escape then leaves it as it was, and the focus goes back to that button. A service set up later is asked about
then, with the answer already given kept.

It comes with the page from the server, which reads the choice's cookie: drawn later, its words were the last thing
to show on the bag and checkout, after 2.5 s. No notice without script, nor on any page but a public one.

## The cookie

D47. The browser writes it at once, and `POST /api/cookie-choice` once more, as Safari forgets within a week what a
script wrote. That route writes only the valid choice that came with the request, so no other site can make one. It is
read each time something is told, so a no given in one tab holds in every other.

## What is sent

Only through `src/lib/measure/`, and only after a yes to that service. Google hears it from its own script, added
once a public page is at rest; Meta from one image for each event (`https://www.facebook.com/tr/`), and its script
is never loaded (research R6). A yes given on a page counts that page too, not what was done on it before.

| When | Google (`gtag event`) | Meta (image, `ev`) |
|---|---|---|
| a public page opens | `page_view` | `PageView` |
| a piece's page opens | `view_item` | `ViewContent` |
| added to the bag | `add_to_cart` | `AddToCart` |
| checkout opens | `begin_checkout` | `InitiateCheckout` |
| an order is placed | `purchase`, `transaction_id` = order number | `Purchase`, `eid` = order number |
| a consultation is sent | `generate_lead` | `Lead` |
| newsletter sign-up | `sign_up` | `CompleteRegistration` |
| a search | `search` (the words) | `Search` |

Pieces go as `item_id` (the web address), `item_name`, `price`, `quantity`; money as whole pounds with
`currency: "EGP"`. A search that looks like an email, an address or a number of 7 digits or more is sent without its words.

The page's address (`page_location`, `dl`) is the site's, the path and only these from the query: `utm_source`,
`utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `utm_id`, each unless it looks like a person's details, and
`gclid`, `fbclid`, `gbraid`, `wbraid`. The one before (`page_referrer`, `rl`) is another site's without its path, or a public
page of ours; on the page back from Paymob it is empty, so the sale is the advert's that brought the customer.

A yes given later in a visit is told that page with what the visit's first page had of these, and where it was come
from, kept in memory until then. A page is told once it has its title, a second later at most.

An order is counted before its page opens, which waits for Google's script to have it, 2 seconds at most. A fault in
any of this is logged, and never stops the shop. What is counted
of it comes with the shop's answer, only for a visitor with a yes.

## Where nothing is sent

Everywhere but on the public pages, each written in `lib/measure/address.ts` as its links spell it: no event, no script
added, Google's switch off. So an order's address in another spelling (`/en/%6Frders/…`) and a page not found are not
told either. `/account…`, `/orders/…`, `/pay/…` and `/newsletter/…` also have `Referrer-Policy: no-referrer`. `/checkout/paying` with a query goes to the same page without it
(`src/proxy.ts`): nothing in it is read.

## Taking it back

Nothing that happens after it is told. Google's script sends what it has within 5 seconds, so what was told just
before may still leave then; it is never a private page. The switch goes off at once; `_ga`, `_ga_*`, `_gcl_*`, `_fbp` and `_fbc` are removed for the host and its parent;
Google's script, if it was loaded, stays silent until the page is opened again, and is then not loaded.
