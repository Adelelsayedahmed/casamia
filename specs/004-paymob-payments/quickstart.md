# Quickstart: check feature 004, phase by phase

Builds on `specs/003-cart-checkout/quickstart.md` (dev databases, Mailpit, `.env` files, the seed,
the review site on :3200). Each phase ends with these green, as in 003:

```
pnpm lint && pnpm typecheck
pnpm --filter backend test            # unit + integration, coverage ≥ 99%, money code 100%
pnpm --filter storefront test         # Vitest, coverage ≥ 99%, money display 100%
pnpm --filter @casamia/paymob-stand-in test    # from phase 1
SITE_URL=http://localhost:3200 pnpm --filter storefront build
ADMIN_EMAIL=… ADMIN_PASSWORD=… MEDUSA_BACKEND_URL=… MEDUSA_PUBLISHABLE_KEY=… MAILPIT_URL=… PAYMOB_STAND_IN_URL=http://localhost:8030 pnpm --filter storefront test:e2e
```

From phase 1, `docker compose -f docker-compose.dev.yml up -d` also starts **the Paymob stand-in**
on :8030 (`contracts/paymob.md`). Put in `apps/backend/.env`:

```
PAYMOB_BASE_URL=http://localhost:8030
PAYMOB_SECRET_KEY=sk_stand_in
PAYMOB_PUBLIC_KEY=pk_stand_in
PAYMOB_HMAC_SECRET=stand-in-hmac-secret
PAYMOB_API_KEY=ak_stand_in
PAYMOB_INTEGRATION_IDS=card:1001,apple_pay:1002,wallet:1003,valu:1004,souhoola:1005,seven:1006
```

These are CI's values (`.github/workflows/ci.yml`); the stand-in signs with
`stand-in-hmac-secret` unless its own `PAYMOB_HMAC_SECRET` says otherwise. The stand-in reaches the
backend's `/hooks/paymob` at `http://host.docker.internal:9000` (set in
the compose file). With Adel's test keys instead, `PAYMOB_BASE_URL=https://accept.paymob.com` and
his keys and integration ids; Paymob must reach `/hooks/paymob` from the internet, so real test-mode
checks run on staging (its HTTPS address) or through a tunnel. After pulling a phase that adds a
module (payment requests in phase 3, refunds in phase 4), run
`pnpm --filter backend exec medusa db:migrate` with the SMTP settings (003's quickstart).

Amounts below are `contracts/money.md`'s examples.

## Phase 1: paying online at checkout

1. Nile sofa in the bag, Alexandria, "Pay online": the ways show; "Place order and pay" → the
   stand-in's page for EGP 69,500. "Pay": the paying page, then the order page "Paid online · EGP
   69,500" (example 1); Mailpit: "Order placed" says paid, the team's "New order" says "Paid
   online". In the admin, the order's panel shows the payment with its reference.
2. Again, and "Decline": back at checkout, "Your payment didn't go through…", the bag and details
   as they were; no order, no email; a code on the bag still unused.
3. Again, and "Close": the paying page says it's confirming; after 2 minutes, "We'll email you…".
   Run the stand-in's `/__test/notice` for that attempt: the order is placed and emailed, with the
   page closed.
4. While the stand-in's page is open: the bag in another tab can't be changed ("Your payment is
   open…"); "Pay on delivery instead" ends the hold and places nothing.
5. Press "Place order and pay" twice, and open the stand-in's page in two tabs: one attempt; pay in
   both (the stand-in allows it): one order, the second payment shown as owed back with the team's
   "Money to refund" email (example 8).
6. Send the same notice three times, one with a wrong HMAC, one with another amount: one order, one
   payment, one email; the wrong ones logged and refused (SC-002, SC-003).
7. Stop the stand-in and place "Pay online": "Paying online is not available right now", cash on
   delivery offered, the bag kept.
8. **With Adel's test keys, on staging**: pay with a test card (Visa 4111 1111 1111 1111, 01/39,
   CVV 123), check the order and the Paymob dashboard; pay with a test wallet (01010101010, MPin and
   OTP 123456); record the real notice as the HMAC test's fixture (research R3).

## Phase 2: payments the team records

1. A cash-on-delivery order of 40,000 (example 6): "Record payment", 10,000 cash at the showroom:
   the panel and the order page show 10,000 paid, 30,000 still to pay; Mailpit: "Payment received".
   Then 30,000 by card machine: paid in full.
2. Record 10,000 twice by mistake and remove one (example 7): struck through with who and when;
   a Paymob payment has no "Remove".
3. Example 2's order with 59,611 left: "Mark delivered" asks for the cash collected (59,611) and
   records it; "Order delivered" says paid in full (example 3).
4. Medusa's own "Capture payment" and "Mark as paid" answer "Use the Casamia order panel".

## Phase 3: asking for a payment

1. Karim's order (85,158, cash on delivery): "Request payment" offers 25,547 (example 2); change it
   to 20,000 and back to 25,547: one request waiting, the first link ended. Mailpit: "Payment
   requested" in the order's language.
2. "Send on WhatsApp" opens `wa.me` with the order's mobile and the message with the link and date;
   "Copy link" copies it.
3. Open the link: the pay page; pay on the stand-in: the order page shows 25,547 paid, 59,611 still
   to pay; the request `paid`; Mailpit: "Payment received" (customer) and "Requested payment paid"
   (team).
4. A new request on another order; record it as paid at the showroom: its link says it was paid.
5. Move a waiting request's end into the past: its link and the panel say at once that it ended (the
   job closes it within 15 minutes); "Request payment" again sends a new one:

   ```bash
   docker compose -f docker-compose.dev.yml exec postgres psql -U casamia -c \
     "UPDATE payment_request SET expires_at = now() - interval '1 minute' WHERE status = 'waiting'"
   ```

6. "Casamia settings": share 25%, link days 3: the next request offers 25% and works 3 days.

## Phase 4: refunds and cancelling paid orders

1. Example 1's order: a cancellation request, "Accept and cancel" asks what is kept (0 by default,
   at most 20,850): 0 → 69,500 back through the stand-in; the order cancelled; Mailpit: "Order
   cancelled" with what comes back, then "Refund" (example 10). Medusa shows one refund of 69,500,
   not two.
2. The same with 20,850 kept (example 11); and with 20,851: refused.
3. Example 12: a showroom-paid order cancelled: "To refund by bank transfer · 10,000"; "Record as
   sent": refunded, "Refund" email (example 13).
4. A Paymob refund the stand-in refuses: "failed" with its reason; "Try again" sends it (example 17).
5. Example 15: 5,000 given back on a delivered order: costs 64,500, nothing still to pay.
6. Example 8's extra payment: "Refund" offers the 69,500 owed back.
7. A cancelled order with nothing paid: no refund step (US4 scenario 6). Medusa's own "Cancel" on a
   paid order: "Use the Casamia order panel".

## Phase 5: polish and staging

1. Every new page and panel in English and Arabic at 375, 768, 1440 and 2560 px; axe clean;
   keyboard alone through "Pay online", the pay page and the panel's money steps.
2. A phone, slow network: "Place order and pay" to a paid order in under 2 minutes on the stand-in
   (SC-001); the panel's "Request payment" in under 1 minute, its email within 2 (SC-005).
3. Staging with Adel's test keys (after his word): phase 1 step 8, phase 3 step 3, phase 4 step 1
   with real test-mode payments and refunds; then Adel's review on his phone and his 2560 px screen
   (SC-006).
