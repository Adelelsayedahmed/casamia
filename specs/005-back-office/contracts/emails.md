# Contract: the emails (feature 005)

Added to `specs/003-cart-checkout/contracts/emails.md` and 004's, whose rules stay: sent by the
worker, one idempotency key per email, tried again every 10 minutes for 24 hours, the customer's in
their language and right to left in Arabic, the team's in English to `orders_email` (D24). A change is
saved even when its email can't be sent.

| Email | Sent when | Key | To | Holds | Phase |
|---|---|---|---|---|---|
| Invitation | A person is added, or invited again | `invite:<token's hash>` | The person | Who invited them, their role, the link (7 days) | 1 |
| New password | `auth.password_reset` for a team member | `password:<token's hash>` | The person | The link, 15 minutes; "If you didn't ask, do nothing" | 1 |
| In production | First move to `in_production` | `order-in-production:<order>` | Customer | Number, the pieces, "we'll write when it is ready", the order page | 2 |
| Ready | First move to `ready` | `order-ready:<order>` | Customer | Number, the delivery day and hours if set, or "we'll call you to agree a day" | 2 |
| Delivery day | The day or hours set or changed (not when removed) | `delivery-day:<team_change id>` | Customer | Day, hours, address, what is to pay on delivery; "changed" when it moved | 3 |
| New consultation | A booking from the site | `consultation-new:<id>` | Team | Everything in it, "Waiting", the page's link | 4 |
| Consultation received | The same, with an email left | `consultation-received:<id>` | Visitor | Place, day, time, "we'll call you within a day" | 4 |
| Consultation confirmed, moved, cancelled | Each one, with an email left | `consultation-<what>:<team_change id>` | Visitor | Place, day, time, address or video link; WhatsApp | 4 |
| Return asked for | A request from the customer | `return-new:<id>` | Team | Pieces, reasons, explanation, how it comes back, what is offered | 6 |
| Return accepted | The team accepts | `return-accepted:<id>` | Customer | Pieces, how they come back, the trip, what they get | 6 |
| Return declined | The team declines | `return-declined:<id>` | Customer | The team's reason, WhatsApp | 6 |
| Return to refund | The pieces are recorded as received, when there is something to refund | `return-received:<id>` | Team | Number, what it comes to now, the day it is due | 6 |
| Refund (004, changed) | A return's refund is sent | 004's | Customer | As 004, "for the pieces you returned" | 6 |

- An order that becomes ready with a day already set sends "Ready" only, with the day in it (FR-012).
- "Delivery day" goes only for the last day and hours set, while the order is open and the day has not
  passed, also when it is tried again: a day changed twice in a moment sends the last one. One the customer
  was already told is not sent again, and it says "changed" only when they were told another before.
- Moving an order back sends nothing; reaching a stage again sends nothing (its key was used).
- "In production" goes only while the order is in production or in quality check, and "Ready" only while
  it is ready, also when it is tried again: none contradicts where the order is.
- A consultation added by hand as confirmed sends the visitor "confirmed"; as waiting, nothing. "Moved"
  is sent when the place, day, time or address of a confirmed one changes. Nothing is sent about a day
  that has passed, nor when one is marked as done. One the mail server did not take is tried again for
  24 hours, unless it is no longer true by then, its day has passed, or a newer change of the booking has
  an email of its own.
- In the consultations' emails to the visitor, the word WhatsApp opens a chat with the shop's number (the
  homepage content's `contact.whatsapp`; without one it is a plain word), "book again on our site" opens the
  shop in their language, and the time is said to be Egypt's, as in the WhatsApp message. Of the call's
  address, only the link itself is one: a code typed after it stays a text.
- The team's email about a booking and the visitor's are each made whatever happens to the other. If one
  could not be made, its event comes again, 5 times in about 15 seconds; none is sent twice.
- An invitation the mail server did not take is tried again for 24 hours, while it still waits. A new
  password's link is over after 15 minutes, so it is not: the person asks again, up to 5 times an hour
  for one address.
- Invitation and password links are never written to the log. Medusa's own line for each request holds
  the whole address, so on a server it is off (`LOG_LEVEL: info` in `deploy/docker-compose.yml`). The
  notifications list that keeps the emails is the Owner's only (`access.md`).
