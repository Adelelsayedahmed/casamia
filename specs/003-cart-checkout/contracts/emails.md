# Contract: the emails (feature 003)

Sent by the worker (research R9). Each email's texts are fixed in code or editable in the admin, as
Adel answers in its phase (FR-044, `docs/content-model.md`). Texts fixed in code live in
`apps/backend/src/emails/messages/en.json` and `ar.json`, never in a template (constitution III).
Customers' emails are in the language of the checkout (`order.metadata.locale`) or of the page they
signed up on, right to left in Arabic. The team's emails are in English. Every customer email about
an order shows the order number and links to the order's page (FR-027).

| Email | Sent when | To | Holds | Phase |
|---|---|---|---|---|
| Order placed | `order.placed` | Customer | Number, lines (with custom measurements), address, delivery fee (or "Free" with an offer), coupon, total, "Includes EGP … VAT (14%)", "Cash on delivery" and its note, what happens next, the order page link | 2 |
| New order | `order.placed` | Team (D24) | Number, customer, mobile, governorate, total, link to the order in the admin | 2 |
| Cancellation request received | `casamia.cancel_request.created` | Customer | That the team will reply | 3 |
| New cancellation request | `casamia.cancel_request.created` | Team | Number, reason, link to the order in the admin | 3 |
| Order cancelled | `order.canceled` | Customer | That the order is cancelled, "as you asked" when it followed a request | 3 |
| Cancellation declined | `casamia.cancel_request.declined` | Customer | That the order goes on, and WhatsApp for questions | 3 |
| Order delivered | `delivery.created` | Customer | Thanks, and "Write a review" for each piece: the order page's link with `?review={productId}`, which opens that piece's form (phase 6) | 3 |
| Sign-in link | `casamia.sign_in_link` | The email asked | The link, that it works once within 30 minutes, and "ignore this email if you didn't ask" | 5 |
| Welcome | `casamia.newsletter.signed_up` | The new address | Welcome, "Explore the shop", and the unsubscribe link at the foot; in the language of the page it signed up from. Not resent when sending fails (like sign-in links) | 6 |

## Sending

- **No duplicates**: each email has an idempotency key, `<event>:<id>`, so a repeated event sends
  nothing twice.
- **Retries**: an email that fails is sent again by a job every 10 minutes, for up to 24 hours
  (FR-028). It never stops or undoes the order it is about.
- **From**: `EMAIL_FROM`, an address on the shop's domain once it is bought; on staging, Resend's
  test sender until then (research R9).
- **Tests**: each email's content is tested in both languages: number, amounts as
  `contracts/pricing.md`, link, and direction. The end-to-end tests read it from Mailpit.
