# Research: Payments with Paymob (feature 004)

Phase 0 of `/speckit-plan`, 2026-12-24. Each item gives the decision, why, and what else was
weighed. Facts about Medusa were read from the installed 2.23.2 packages (`node_modules`), not from
memory. Facts about Paymob come from Paymob's developer documentation
(https://developers.paymob.com/paymob-docs, "Create Intention", "HMAC") and Paymob's own
integration guide (https://github.com/PaymobAccept/Paymob-AI-Integration-Skill); the ones marked
**check in test mode** are confirmed with Adel's test keys in phase 1 before anything is built on
them. Data structures follow `data-model.md` (D29–D35), approved by Adel on 24 Dec 2026
(constitution, Data Model Decisions). Looks are picked by Adel from samples in each phase; nothing
here settles a look.

## R1. Stay on Medusa 2.23.2; Paymob through a payment provider of ours

- **Decision**: a Medusa payment module provider `paymob` (id `pp_paymob_paymob`) in
  `apps/backend/src/modules/paymob/`, registered on the Egypt region beside 003's manual provider
  (`pp_system_default`, cash on delivery). It talks to Paymob's API with `fetch`; no Paymob package
  is added (none is maintained for Medusa, `docs/tech-spec.md`).
  - `initiatePayment`, `updatePayment`: keep the attempt's data (D29) and nothing else. The
    intention itself is created by the hold workflow, with the session's id as its reference (R2),
    so the shopper's details, which Paymob needs, are never copied into the session (Medusa keeps
    whatever a session is started with).
  - `authorizePayment`: answers `captured` when the session's `data` holds a confirmed Paymob
    transaction (written by the confirmation route, R3), and `pending` otherwise. It never calls
    Paymob, so it can't be talked into "paid".
  - `capturePayment`: nothing to do (Paymob takes the money at once); returns the data.
  - `refundPayment`: Paymob's refund API (R10).
  - `cancelPayment`, `deletePayment`: nothing to do (an unpaid intention simply ends, R2).
  - `getPaymentStatus`: as `authorizePayment`; `retrievePayment`: the data as kept. Paymob's
    inquiry (R7) is asked by the shop's own routes and job, never by Medusa through the provider.
  - `getWebhookActionAndData`: `not_supported`, so Medusa's own `/hooks/payment/…` route does
    nothing (R3).
- **Settings**: `PAYMOB_BASE_URL` (`https://accept.paymob.com`; the stand-in's address in
  development and CI, R13), `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_HMAC_SECRET`,
  `PAYMOB_API_KEY` (inquiry only), `PAYMOB_INTEGRATION_IDS` (the methods Adel switched on:
  card, Apple Pay, wallet, valU, souhoola, seven, as `name:id` pairs). Test and live use the same
  base URL; the keys and integration ids choose the mode. Only in `.env`, never committed
  (constitution, Security). Without them the backend starts, and checkout offers cash on delivery
  only with "Paying online is not available right now" (the spec's "Paymob is down" case).
- **Rationale**: Medusa's payment records (collections, sessions, payments, captures, refunds) are
  what its order totals and admin read; a provider puts Paymob's money in them.
- **Alternatives**: calling Paymob from routes and keeping payments in tables of our own: Medusa's
  order would never know it was paid, and its refund idempotency (R10) would be rebuilt.

## R2. One Paymob intention per attempt to pay

- **Decision**: every "Place order and pay", and every "Pay now" on a requested payment, creates a
  Medusa payment session of the `paymob` provider, then one intention for it (the hold workflow,
  R1, R4), which is written on the session:
  `POST {base}/v1/intention/`, header `Authorization: Token <secret key>`, with
  - `amount`: the amount in piasters (whole pounds × 100), `currency: "EGP"`;
  - `payment_methods`: the integration ids of `PAYMOB_INTEGRATION_IDS`;
  - `items`: one per bag line (name, amount, quantity), or one "Payment for order 1043";
  - `billing_data`: the order's name, email and mobile (Paymob refuses an intention without a
    phone number), the governorate and street;
  - `special_reference`: the Medusa payment session id (unique per attempt); Paymob sends it back
    as `merchant_order_id`;
  - `notification_url`: `{backend}/hooks/paymob` (R3);
  - `redirection_url`: the storefront's return page (R6);
  - `expiration`: 30 minutes (**check in test mode**: the unit is seconds in Paymob's guide).
    The session keeps `{ intention_id, intention_order_id, client_secret, expires_at }` (D29); the
    shopper is sent to `{base}/unifiedcheckout/?publicKey=<public key>&clientSecret=<secret>`
    (**check in test mode**). The client secret is kept with the attempt, as Medusa's Stripe
    provider keeps its payment's secret, so "Return to payment" and "Place order and pay" sent again
    open the same page (FR-006); it opens only this one payment's page. The checkout's language is
    kept in the bag's hold (D33) for the order and emails made when Paymob confirms (Adel, 24 Dec
    2026: the best practice).
- **Rationale**: one intention per attempt keeps every Paymob transaction tied to exactly one
  session, so a confirmation always finds its bag or order (constitution II, every payment linked
  to its order).
- **Alternatives**: Paymob's payment links made in its dashboard (the tech spec rules them out:
  not tied to the order); reusing one intention for retries: Paymob documents no way to change its
  amount, and the bag's total can change between attempts.

## R3. Paymob's confirmation: our own route, verified, idempotent

- **Decision**: Paymob posts every transaction to `POST /hooks/paymob` (a custom route, outside
  `/store` and `/admin`, no key needed). The route:
  1. Verifies the `hmac` query value: HMAC-SHA512 with `PAYMOB_HMAC_SECRET` over the
     concatenation, without separators, of these fields of `obj`, in this order: `amount_cents`,
     `created_at`, `currency`, `error_occured`, `has_parent_transaction`, `id`, `integration_id`,
     `is_3d_secure`, `is_auth`, `is_capture`, `is_refunded`, `is_standalone_payment`, `is_voided`,
     `order.id`, `owner`, `pending`, `source_data.pan`, `source_data.sub_type`,
     `source_data.type`, `success`; booleans as `true`/`false`; compared in constant time. A wrong
     or missing HMAC is refused (401) and logged; nothing changes (SC-002). (**check in test
     mode**: a real callback recorded with the test keys becomes the test fixture, with its HMAC.)
  2. Finds the session by `obj.order.merchant_order_id` (our session id, not signed) and accepts
     it only when the session's `intention_order_id` equals the signed `obj.order.id`, the amount
     equals the session's, and the currency is EGP. Anything else is refused and logged. A paid
     notice whose reference or way to pay the shop does not know is not taken at its word: Paymob is
     asked instead (contracts/paymob.md "Match", 26 Dec 2026).
  3. Runs one workflow per transaction, keyed by Paymob's transaction id `obj.id` (Medusa's
     workflow idempotency), so a repeated callback changes nothing (FR-011, SC-003).
  4. Answers 200 once verified, whatever the outcome, so Paymob does not resend a handled
     callback; a failure inside is logged and retried by the job of R7.
  - A refund's own callback (`has_parent_transaction: true`, `is_refunded`) only confirms a refund
    already recorded (R10).
- **Medusa's own `/hooks/payment/pp_paymob_paymob`** is left to do nothing (R1): its
  `processPaymentWorkflow` would place the order with Medusa's `completeCartWorkflow` directly,
  skipping Casamia's placing steps (003 R7: stock records, the order's language and page key, the
  bag's code taken off), and it keeps a payment it could not turn into an order without telling
  anyone.
- **Rationale**: constitution II and Security: only Paymob marks money paid (this verified
  notice, or its answer to our own question, R7); webhooks verified and idempotent.

## R4. The bag is held while its payment is open (D33)

- **Decision**: "Place order and pay" checks the bag exactly as 003's cash-on-delivery placing
  does (prices, code, fee, availability, the shopper's total; FR-002), then, under the bag's lock:
  - writes `Cart.metadata.payment_hold` = `{ session_id, amount, until, locale }` (until = the
    intention's end, 30 minutes; locale = the checkout's language, for the order and its emails);
  - reserves the bag's pieces at the Workshop with Medusa reservations marked "held while paying"
    (ready-made and one-of-a-kind pieces can't be sold to someone else meanwhile);
  - counts the code's use (Medusa promotion `registerUsage`), so its last use can't go to someone
    else meanwhile.
    While held, every route that changes the bag (pieces, quantities, code, details) answers
    `payment_open` and the bag and checkout pages say a payment is open on Paymob's page, with
    "Return to payment" and "Pay on delivery instead". The hold ends:
  - when the order is placed (R5): the hold's reservations and code use are handed to the order;
  - when Paymob reports the payment declined or failed (R3);
  - when the shopper chooses "Pay on delivery instead" or "Change the bag";
  - when it runs out (a job every 5 minutes, R7, after asking Paymob about it).
    Ending a hold removes its reservations and gives the code's use back.
- **A payment confirmed after its hold ended** (the shopper let go of it, then paid in another
  tab): if the bag is unchanged and has no order, the order is placed as paid, in English (the hold
  and its checkout language are gone); if the bag became an order meanwhile (cash on delivery), the
  payment is recorded on that order (paid, or overpaid and flagged, FR-012); if the bag changed,
  the payment is refunded in full through Paymob at once and logged for the team
  (`paymob_unmatched`). Emails for a refund with no order wait for Adel's texts (phase 1 PR).
- **Rationale**: the spec's edge cases (the order exactly as agreed; nothing runs out while paying)
  hold without guessing, and no money is ever left without an order.
- **Alternatives**: holding the bag without reserving anything, and refunding in full when
  something ran out before Paymob confirmed (a rare paid shopper gets a refund and no order). Adel
  picked the hold with reservations, D33 A (24 Dec 2026).

## R5. Placing the order when Paymob confirms

- **Decision**: a workflow `confirm-checkout-payment`, run by the confirmation route (R3) under the
  bag's lock:
  1. the transaction is written on the session (`transaction_id`, `method` from `source_data.type`
     and `sub_type`, the card's last four digits from `source_data.pan`, `paid_at`);
  2. the hold's reservations and code use are released inside the same workflow (compensated if a
     later step fails), then 003's `place-order` steps run with the `paymob` session in place of
     cash on delivery: stock records, Medusa's `completeCartWorkflow` (which authorizes the session:
     `captured`, R1), the order's language, page key and code;
  3. Medusa's `capturePaymentWorkflow` captures the full amount, so the order is paid;
  4. the "Order placed" emails go out saying it is paid (FR-022).
     If Medusa still refuses to place it (it can't happen while held; it can after a hold ended), the
     payment is refunded in full (R10), the hold ends, its attempt is `canceled` (kept with its
     transaction, so it never completes the bag later and a notice sent again finds it), and it is
     logged for the team (`paymob_place_failed`, `paymob_unmatched`); emails for it wait for Adel's
     texts, as in R4. A payment refunded with no attempt left is remembered for 7 days, so a notice
     sent again doesn't ask Paymob twice; Paymob refuses refunding more than is left anyway.
- **Rationale**: the same placing steps as cash on delivery, so both kinds of order look the same
  everywhere (FR-004).

## R6. The return page

- **Decision**: Paymob sends the shopper back to `/[locale]/checkout/paying` (and, for a requested
  payment, `/[locale]/pay/[key]/done`). The page reads nothing from Paymob's query string: it asks
  the backend, every 2 seconds for up to 2 minutes, where the bag's payment stands:
  - `placed`: goes to the order page (with its key);
  - `failed`: back to checkout with "Your payment didn't go through…" and the bag as it was
    (FR-005);
  - `pending`: "Confirming your payment…"; after 2 minutes, "We'll email you as soon as it's
    confirmed; your bag is kept" (the clarify step's open point).
    After 20 seconds without a callback, the backend asks Paymob itself (R7).
- **Rationale**: the redirect's query string is not trusted (constitution II); polling one small
  route costs nothing at Casamia's scale.

## R7. Lost callbacks and payments still open

- **Decision**: a job every 5 minutes asks Paymob (`GET {base}/api/ecommerce/orders/{intention
order id}` with a token from `POST {base}/api/auth/tokens` and `PAYMOB_API_KEY`, **check in test
  mode**) about every hold older than 2 minutes and every requested-payment session opened in the
  last 30 minutes without an answer. A transaction found paid is handled exactly as a callback (R3,
  same idempotency key); a hold past its end with nothing paid is ended (R4). The return page's
  20-second check (R6) uses the same call.
- **Added in phase 3's review (25 Dec 2026)**: an attempt declined or let go of is asked about until
  15 minutes after its page's end too, as the customer can try again on the same Paymob page and
  that second notice can be lost; a payment Paymob gave whose recording was cut off is finished; an
  attempt the server stopped making (no page yet) is ended; one that goes wrong is logged and never
  keeps the others waiting.
- **Rationale**: a callback can be lost (our server restarting), and Paymob's docs promise no
  resend; the money must still become an order or a recorded payment. Paymob's answer comes from
  Paymob over TLS to a request made with the secret key, so it counts like the notice (constitution
  II, 2.1.0; Adel, option B, 24 Dec 2026). Stripe documents the same practice: the webhook is
  required, and the landing page also fulfills by asking Stripe's API with the secret key, with
  fulfillment safe to run more than once (https://docs.stripe.com/checkout/fulfillment).
- **Alternatives considered**: A, only the signed notice places the order and the answer only
  warns the team; C, the team places the order from a "Payments waiting" page. Both leave a
  customer who paid without an order until someone acts.

## R8. Every payment is a Medusa payment on the order (D29, D30)

- **Decision**:
  - **At checkout, paid online**: the bag's payment collection with its `paymob` payment, captured
    in full (R5).
  - **At checkout, cash on delivery**: 003's collection with a `pp_system_default` payment,
    authorized for the total: "to collect on delivery". It is cancelled (Medusa `cancelPayment`)
    once the order is paid in full another way, so nothing is left to capture.
  - **A payment the team records** (cash or card machine at the showroom, cash on delivery, bank
    transfer): its own payment collection on the order (Medusa `createPaymentCollectionsStep` and
    the order link), with one `pp_system_default` payment authorized and captured at once; its way,
    date and note in the collection's `metadata` (D30). Marking delivered with money still to pay
    records the cash this way, in the same step (FR-014).
  - **A requested payment paid online**: the request's own payment collection (D31) with its
    `paymob` payment, captured on the callback.
  - **Removing a recorded payment made by mistake**: a Medusa refund of that whole payment, marked
    `metadata.removed` (who and when come from the refund), shown as "removed", never as a refund
    (FR-015); Paymob payments can't be removed.
  - **Paid, still to pay** (`contracts/money.md`, money code at 100%): paid = captures − refunds
    over every payment; still to pay = the order's total − paid, never below 0; an order with
    nothing left is paid.
  - **Medusa's own money buttons are closed** for the team (middlewares, 403 with "Use the Casamia
    order panel"): capture, refund, mark as paid, new payment collections, and "Cancel order" once
    money was paid (R11). The store's `/store/payment-collections…` routes are closed too: only our
    routes start a payment (R4, R9).
- **Rationale**: Medusa's own order page, totals and reports stay right; each payment has its own
  record, so removing one never blocks recording another (a single collection would refuse a new
  capture beyond the first authorization).
- **Alternatives**: one capture per recorded payment on 003's collection (a removed one would keep
  blocking the authorized amount); a table of our own for recorded payments (Medusa's order page
  would show them unpaid). Shown to Adel with D30.

## R9. Requested payments (D31)

- **Decision**:
  - "Request payment" (amount = the store's share of the total, rounded to the pound, capped at
    what is still to pay; the team may change it, FR-007) creates the request, its own payment
    collection for the amount, and a link key; the email goes out (FR-022).
  - The link is the storefront's `/[locale]/pay/[key]` (the order's language). The page shows the
    amount, the order number and until when the link works; "Pay EGP 25,547" starts a session and
    intention (R2) and sends the customer to Paymob. A paid, ended or replaced link says so.
  - "Send on WhatsApp" is a plain link built in the panel:
    `https://wa.me/<order's mobile, digits only>?text=<the message in the order's language>`. It
    opens the team's own WhatsApp; nothing is sent by the backend (spec Clarifications).
    "Copy link" copies the link.
  - "Change amount" replaces the request: the old link ends, a new request, link and email go out.
  - A job every 15 minutes ends requests past `expires_at` (7 days by default, D34).
  - A payment through a link that ended or was replaced while it was being paid (a Paymob page
    opened before the end) is recorded on its order like any other. Only money beyond what the
    order costs (paid twice, or a cancelled order beyond the amount kept) is flagged for refund,
    worked out from the amounts (`data-model.md`, Money on an order), and the team is emailed
    (FR-012, FR-023).
- **Rationale**: the link is Casamia's own address, so its expiry and its tie to the order are
  ours; Paymob's intentions only live 30 minutes, so a new one is made at each press.

## R10. Refunds

- **Decision**:
  - **Money paid online**: Medusa's `refundPaymentWorkflow` on the Paymob payment, with an
    idempotency key, so a refund sent twice reaches Paymob once (Medusa 2.23 keeps refunds
    `pending`, `succeeded` or `failed`, and retries a failed one with the same key). The provider
    calls `POST {base}/api/acceptance/void_refund/refund` with `{ transaction_id, amount_cents }`
    and `Authorization: Token <secret key>` (**check in test mode**). A refund Paymob refuses shows
    its reason and can be tried again (FR-018). Seven allows full refunds only (Paymob's guide), so
    the panel offers only the full amount for a seven payment.
  - **Money paid by hand**: "to refund by bank transfer" rows (D32) until the team records the
    transfer as sent; then a Medusa refund on the recorded payments (latest first) mirrors it, so
    Medusa's totals stay right (FR-019).
  - **A partial refund on an order not cancelled** (FR-020): the same as above, for any amount up
    to what was paid online.
  - Every refund emails the customer (how much, how) (FR-022).
- **Rationale**: Medusa's refund records and idempotency are already built and tested.
- **As built (phase 4, 25 Dec 2026)**: not Medusa's `refundPaymentWorkflow`. It asks Paymob while it
  holds the payment, and writes its refund as made before the answer is known, so a slow or lost
  answer would show money as gone back that was not. Our own flow writes the `order_refund` as
  `pending` first, asks Paymob with no lock held, and writes Medusa's refund (and the order's
  transaction) only once Paymob says it made it. The provider's `refundPayment` only records, and
  refuses a refund that is not ours, so nothing else in Medusa can send money back. Paymob's refund
  call takes no idempotency key: what keeps a refund from going twice is that one still `pending` is
  never sent again until Paymob says it failed or has no record of it after an hour, and that a refund
  is made only while the money is as the team saw it (`seen`, contracts/admin-api.md). Paymob's number
  for each refund is kept on it, so a late message about one try is never taken for another; a refund
  the order was not waiting for is written on it and the team is told.

## R11. Cancelling a paid order

- **Decision**: "Accept and cancel" (003) and a new "Cancel order" on the panel (for a request made
  on WhatsApp) open one refund step when money was paid: the amount kept (0 by default; at most 30%
  of the order's total and never more than was paid less refunds, FR-017, contracts/money.md) and the rest to refund, split the way
  it came (online first back through Paymob; the rest by bank transfer). Then our workflow
  `cancel-paid-order` runs Medusa's own cancel steps (reservations released, uncaptured payments
  cancelled, `order.canceled` event, 003's hook answering a waiting request) **without** Medusa's
  automatic refund of every captured payment (`refundCapturedPaymentsWorkflow`, which would refund
  the kept part too and record refunds no one made, FR-021); the refunds chosen are made as in R10.
  The kept amount is stored on the order (D32). Medusa's own "Cancel order" stays for an order with
  nothing paid, as in 003.
- **Rationale**: the feature 003 review's finding (`docs/decisions.md`, Orders and money 11).
- **As built (phase 4, 25 Dec 2026)**: Medusa's own cancel also writes a credit line for the refunds
  it makes. Ours makes no credit line, as Paymob's refunds come after; the panel and the order's page
  work the money out from `contracts/money.md`, while Medusa's own summary on its order page can show
  an "outstanding amount" once money was given back.

## R12. Emails

- **Decision**: new React Email templates, sent as in 003 (SMTP, retries, idempotency keys):
  payment requested (with the link), payment received (online or recorded; a cash payment recorded
  while marking delivered goes in "Order delivered" instead of a second email, the clarify step's
  open point), refund made (Paymob) or sent (bank transfer), and "we couldn't place your order;
  your payment was refunded"; for the team: a requested payment paid, a payment needing a refund
  (FR-012), an order that couldn't be placed and was refunded. "Order placed" gains the paid line
  (FR-022). Texts in the code in both languages (as 003), each asked admin-or-code in its phase.

## R13. Tests and Paymob's stand-in

- **Decision**: a small stand-in for Paymob, `tools/paymob-stand-in` (Node, no dependencies), run
  in `docker-compose.dev.yml`, CI's e2e job and `deploy/tests`, like Mailpit. It answers the
  intention, refund, auth-token and inquiry calls, shows a plain "Paymob test page" with "Pay",
  "Decline" and "Close" buttons and a choice of method, signs its callbacks with the HMAC of R3,
  and sends the browser back to `redirection_url`. The backend reaches it only through
  `PAYMOB_BASE_URL`: no test-only code in the apps.
  - Unit tests (money at 100%: `contracts/money.md`), integration tests against Postgres, Redis and
    the stand-in (every callback case of R3, R4, R5 and R7), e2e in English and Arabic at 4 widths
    with axe, Mailpit for every email.
  - With Adel's test keys: the quickstart's "real Paymob" steps by hand on staging and once on a
    computer (a test card, a declined attempt, a refund); the recorded real callback becomes a
    fixture of the HMAC test (R3).
- **Rationale**: CI must not depend on Paymob being reachable, and no test may be skipped
  (CLAUDE.md); the real check is done once by hand with the test keys.

## R14. Limits and security

- **Decision**: "Place order and pay" shares 003's placing limit; starting a requested payment is
  limited to 10 an hour per link; the confirmation route accepts bodies up to 64 KB; Paymob's
  secret, HMAC secret and API key never leave the backend; the client secret is passed to the
  browser once (R2). The order page and pay page stay `noindex`, `no-store`. Until staff roles
  (005), only the owner's account can record, request or refund.

## R15. The default share and the link's life (D34)

- **Decision**: two settings on 003's "Casamia settings" panel: the share asked for (whole
  percent, 1–100, 30 to start) and the days a payment link works (1–30, 7 to start), kept in
  `Store.metadata` beside `orders_email` (FR-026).
