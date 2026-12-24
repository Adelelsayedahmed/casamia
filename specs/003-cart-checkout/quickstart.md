# Quickstart: check feature 003, phase by phase

Builds on `specs/002-catalogue/quickstart.md` (dev databases, `.env` files, the seed, the
placeholder catalogue, the review site on :3200). Each phase ends with these green, as in 002:

```
pnpm lint && pnpm typecheck
pnpm --filter backend test            # unit + integration, coverage ≥ 99%, money code 100%
pnpm --filter storefront test         # Vitest, coverage ≥ 99%, money display 100%
pnpm --filter @casamia/phone test     # from phase 2 (research R6)
SITE_URL=http://localhost:3200 pnpm --filter storefront build
ADMIN_EMAIL=… ADMIN_PASSWORD=… MEDUSA_BACKEND_URL=… MEDUSA_PUBLISHABLE_KEY=… MAILPIT_URL=http://localhost:8025 pnpm --filter storefront test:e2e
```

From phase 2 on, `docker compose -f docker-compose.dev.yml up -d` also starts **Mailpit**: SMTP on
:1025, its inbox at http://localhost:8025. Set the backend's `SMTP_HOST=localhost`,
`SMTP_PORT=1025`, `EMAIL_FROM=Casamia <orders@casamia.test>` to read every email there. Without
them, emails go to the backend's log. Put them in `apps/backend/.env`, not only on the command
line: a `medusa` command run without them (`db:migrate`, `seed`, `exec`) switches the database's
email provider back to the log, and the backend keeps writing emails there until the command is
run again with them.

After pulling a phase that adds a module or link (cancellation requests in phase 3, the wishlist
in phase 5, the newsletter in phase 6), run `pnpm --filter backend exec medusa db:migrate` before
starting the backend. The seed adds the manual payment provider to the Egypt region (phase 2):
run `pnpm --filter backend seed` again on an existing database.

## Phase 1: the bag

1. On a product page pick a size and fabric, then "Add to bag": the "added" panel shows the piece,
   "Bag (1)" in the header. Add the same choice again: one line, quantity 2.
2. Add the Nile sofa at 242 × 100 × 85 cm: its line shows the measurements and EGP 83,658. Add
   the fabric swatches. Open `/en/bag` and `/ar/bag`: lines, unit prices, totals, Arabic right to
   left.
3. Change a quantity to 3, then to 0: totals and the header follow, 0 removes the line. Type 100:
   refused with a message.
4. Close the browser and come back: the same bag. In the admin, change a variant's price: the bag
   shows the new price and says it changed.
5. Untick "allow backorder" on a one-off variant with stock 0: its product page shows "Sold out";
   in a bag that held it, the line is marked and checkout cannot go on. Unpublish a product in a
   bag: marked as no longer available.
6. `curl` `POST /store/carts/:id/line-items` with the key: 404. `bag-lines` with a `unit_price` in
   the body: the backend's price is used.

## Phase 2: checkout and the order

1. In the admin, "Delivery fees": type fees for Alexandria (1,500) and Giza (0), leave the rest
   empty, save; time setting all 27 (SC-007, under 10 minutes). Set the team's email on the Store
   page's "Casamia settings".
2. With a EGP 68,000 sofa in the bag, open `/en/checkout`: contact, one mobile, address. Pick
   Alexandria: delivery EGP 1,500, total EGP 69,500, "Includes EGP 8,535 VAT (14%)". Pick Giza:
   "Free". Pick Luxor (no fee): the message and WhatsApp, no Place order.
3. Leave the street empty, type a mobile "12345" and an email without "@": a message by each
   field, in both languages. A UAE mobile (+971 50 123 4567) is accepted.
4. Place the order, pressing twice: one order; the confirmation shows its number and next steps;
   the bag is empty. Mailpit holds the confirmation (in the checkout's language) and the team's
   email.
5. In the admin, the order shows every detail; the "Casamia order" panel shows the building,
   floor, apartment, landmark, language and the custom measurements.
6. Change the sofa's price in another tab before placing: the order is not placed, the new total
   shows. Stop the backend and place: "could not be placed", the details stay, nothing is made.
7. Stop Mailpit and place an order: the order is placed; start Mailpit: the email arrives within 10
   minutes.

## Phase 3: handling and following the order

1. Open the order from its email link: number, status Placed, lines, address, fee, total and VAT,
   "Cash on delivery", EGP 69,500 to pay. Change one character of the key: "not found", nothing
   else.
2. "Ask to cancel" with a reason: the page says it was sent; the team's email and the panel show
   it; Decline → the customer's email, the order goes on. Ask again, Accept → Cancelled, the
   cancelled email, stock back.
3. On another order, "Capture payment" in the admin, then "Mark delivered" in the panel: the order
   page shows paid and Delivered, no "Ask to cancel", WhatsApp for returns; the delivered email
   arrives.
4. `curl` `GET /store/orders/{id}`: 404.

## Phase 4: coupon codes and free-delivery offers

1. In "Codes and offers" make `SHOWROOM10` (10%), `OLD` (ended yesterday), `MIN50K` (10%, minimum
   50,000), `ONCE` (EGP 500, 1 use).
2. Bag of EGP 47,990 + `SHOWROOM10`: discount 4,799, 43,191. Add the sale armchair and the EGP
   68,000 sofa instead: 10,879 off, with Alexandria 99,413, "Includes EGP 12,209 VAT (14%)"
   (`contracts/pricing.md`, example 5).
3. `OLD`, `MIN50K` on 47,990, `NOPE`: each refused with its reason, prices unchanged. Place an
   order with `ONCE`, then try it in a new bag: "used up". The order shows the code and its amount
   in the admin and on its page.
4. Make two offers: "Textiles from 5,000" and "Mattresses and Textiles from 20,000". Throws and
   cushions of EGP 6,200 to Alexandria: the fee crossed out, "Free", total 6,200, "Includes EGP
   761 VAT (14%)". Add a sofa: the fee returns (74,900 with EGP 5,400 of throws). A mattress of
   24,000 with pillows of 1,800: Free (`contracts/pricing.md`, examples 11–13).
5. An offer "from 50,000" and a bag of 52,000 with `SHOWROOM10`: the fee applies (46,800 after
   the code). An offer limited to Giza: no effect for Alexandria. An offer with a code: free only
   once its code is applied.

## Phase 5: accounts and the wishlist

1. "Account" → sign in with a new email: Mailpit has the link; open it: signed in, account made.
   Open the same link again: "expired or used", with "send a new link".
2. Place an order signed in with "save for next time"; sign out, sign in on another browser: the
   order is in the history, the next checkout is filled in. An older guest order with the same
   email is in the history.
3. Add a piece on one browser: the other's bag holds it. With a guest bag, sign in: the lines join
   the account's bag.
4. Save two pieces to the wishlist, remove one, check on the other browser. As a guest, save:
   sign in, then the piece is saved. Unpublish a saved piece: it leaves the wishlist.

## Phase 6: newsletter and reviews

1. Sign up from the footer on `/ar`: Arabic welcome in Mailpit; again: same thank-you, one entry.
   Unsubscribe link: the page confirms; the admin "Newsletter" list shows it unsubscribed; the
   CSV holds the subscribed addresses.
2. On a delivered order's page, "Write a review" for one piece: the page thanks; the admin
   "Reviews" page shows it waiting; approve: it shows on the product page. The same piece in the
   same order: "already reviewed". An order not delivered: no review form.

## Phase 7: polish and staging

1. Every new page at 375, 768, 1440 and 2560 px in both languages: no sideways scroll; axe: no
   serious or critical issue; a keyboard alone completes a purchase (SC-010). Checked by
   `responsive.spec.ts`, each feature 003 browser test, `checkout.spec.ts` ("very long names…")
   and `keyboard-purchase.spec.ts` (`--project=keyboard`).
2. Time a first purchase on a phone from a full bag (SC-001, under 3 minutes); the bag and
   checkout pages' LCP under 2.5 s (SC-011). Checked by `lcp.spec.ts`
   (`--project=speed-en --project=speed-ar`, run on their own); the results are in
   `checklists/success-criteria.md`.
3. On staging (after Adel says so): the SMTP settings for Resend in `deploy/.env`, the migrations,
   the delivery fees, then the post-deploy check (`pnpm test:post-deploy`) and Adel's review
   (SC-012).
