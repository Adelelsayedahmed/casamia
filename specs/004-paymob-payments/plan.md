# Implementation Plan: Payments with Paymob

**Branch**: `004-paymob-payments` (each phase on its own branch and PR) | **Date**: 2026-12-24 |
**Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-paymob-payments/spec.md`

## Summary

Customers pay online through Paymob at checkout, beside 003's cash on delivery, and the team handles
every payment on the order: asking for a payment, recording payments taken by hand, refunding, and
settling a cancelled paid order. Approach (`research.md`):

- **A Paymob payment provider of our own** in Medusa (`pp_paymob_paymob`), so every amount of money
  is in Medusa's payment records and its order totals stay right (R1, R8).
- **One Paymob attempt (intention) per press**, its ids on the Medusa payment session; the shopper
  pays on Paymob's Unified Checkout page; no card data reaches Casamia (R2).
- **Paymob's notice comes to our own route**, `/hooks/paymob`: HMAC-verified, matched by Paymob's
  signed order id and the amount, handled once per transaction. It places the order through 003's
  own placing steps, paid. Medusa's own payment webhook is left doing nothing, because it would
  place orders without Casamia's steps (R3, R5).
- **The bag is held while it is paid** (D33 A): it can't change, and its pieces and its code's use
  are reserved, so the order is always exactly what was paid for (R4).
- **The return page only asks** where the payment stands; a job asks Paymob about lost notices (R6,
  R7).
- **Every payment is its own Medusa payment collection on the order**: online at checkout, a
  requested payment, or one the team records; removing one by mistake is a marked refund (D30, R8).
- **Two small modules**: `payment_request` (D31), with its own pay page and link, email and
  "Send on WhatsApp", and `order_refund` (D32), for refunds through Paymob or by bank transfer.
- **A cancel of our own for paid orders**: Medusa's cancel would refund every payment in full by
  itself, so the panel asks what is kept first and refunds the rest the way it came (R11).
- **Medusa's own money buttons are closed** for the team; the "Casamia order" panel does it all.
- **A Paymob stand-in** for development, CI and the deploy tests; Adel's test keys for the real
  checks on staging (R13).

**The data model** (`data-model.md`, D29–D35) was approved by Adel on 24 Dec 2026, the
recommended option in each (https://claude.ai/artifact/EruRyVdBqBBsXi6T4mVSBq), with two spec
corrections (SC-004, FR-012) and the edge case of D33 A written into the spec.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict) on Node 24.23.0 LTS, unchanged.

**Primary Dependencies**:
- **Unchanged**: Next.js 16.5.1, React 19.3.1, next-intl 4.16.3, Tailwind CSS 4.3.5, zod 4.6.7,
  `@medusajs/js-sdk` 2.23.2 (storefront); Medusa 2.23.2 (payment, order, cart, inventory,
  promotion, notification modules), `@medusajs/ui` 4.3.2, nodemailer, React Email (backend).
- **New**: none in the apps. Paymob is called with Node's `fetch` and `node:crypto` (HMAC); no
  Paymob package (none is maintained for Medusa).
- **Tooling**: `tools/paymob-stand-in` (Node 24, no dependencies, a workspace package with its own
  tests), in `docker-compose.dev.yml`, CI's e2e job and `deploy/tests`, like Mailpit.

**Storage**: PostgreSQL 17 (Medusa's payment records; two new tables, D31 and D32); Redis 8
(locks, workflow idempotency, events), unchanged.

**Testing**: as 003. Jest (backend unit and HTTP integration against Postgres, Redis, Mailpit and
the stand-in), Vitest (storefront), Playwright with axe (English and Arabic, 375/768/1440/2560 px),
the stand-in's own tests. Money code (`contracts/money.md`, the provider, the notice route) at
100%; everything else ≥ 99%. The HMAC test uses a real test-mode notice once Adel's keys exist.

**Target Platform**: unchanged (the Oracle A1 server in Jeddah for staging; Docker Compose).

**Project Type**: web application (pnpm monorepo: `apps/backend`, `apps/storefront`, `packages/*`,
`tools/*`).

**Performance Goals**: SC-001 (to a paid order in under 2 minutes on a phone), SC-005 (a request in
under 1 minute, its email within 2), SC-007 (a Paymob refund on the order within 5 minutes). The
notice route answers within 1 s; the return page asks every 2 s.

**Constraints**: only Paymob (its verified notice, or its answer to our own question when the
notice is lost) or the team's record marks money paid (constitution II, 2.1.0); no card data on Casamia's servers; secrets only in `.env`; free hosting only.

**Scale/Scope**: tens of orders a day; 6 new storefront pages or states, 5 new panel steps, 6 new or
changed emails, 2 modules.

## Constitution Check

*GATE: passed before research; re-checked after the design below.*

| Principle | How this plan meets it |
|---|---|
| I. The backend owns every business rule | Every amount (paid, still to pay, the share asked, what is kept, refunds) is the backend's, `contracts/money.md`; the storefront and panel only show them |
| II. Paid in full, confirmed safely | "Pay online" or cash on delivery, full price; only Paymob (the HMAC-verified notice, R3, or its answer to our own question, R7) or the team's record marks money paid; the return page never does; no card data (Paymob's page); every payment on its order; payment links made from the order in the admin; cancellations only by the team, refunds the way the money came (R10, R11). This feature completes principle II |
| III. Bilingual, right to left | New pages, panel parts and emails in English and Arabic, logical CSS; texts in code or admin as Adel answers per phase |
| IV. Quiet luxury, the approved design | Each new page, state, panel part and email picked by Adel from samples in its phase |
| V. Thoroughly tested | Many tests per phase (unit, integration, e2e, axe), money at 100%; every notice case and both "twice at once" cases tested; no test-only code in the apps (the stand-in is a separate tool) |
| VI. Simple and portable | No new dependency in the apps; the stand-in is one small Node tool; Docker Compose unchanged apart from the stand-in in dev and tests |
| Security | Secrets in `.env`; HMAC verified in constant time; notices idempotent; limits on the new store routes; the pay link's key made like the order page's |
| Data Model Decisions | D29–D35 shown to Adel with options before any migration |
| Development workflow | One phase per PR; CI green before merge; staging only on Adel's word |

No violations; Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/004-paymob-payments/
├── spec.md, checklists/requirements.md
├── plan.md              # this file
├── research.md          # R1–R15
├── data-model.md        # D29–D35 (approved 24 Dec 2026)
├── quickstart.md        # checks, phase by phase
├── contracts/
│   ├── paymob.md        # calls to Paymob, the notice route, the stand-in
│   ├── store-api.md     # place (online), the bag's payment, order pages, payment requests
│   ├── admin-api.md     # the panel's money steps, closed Medusa routes, settings
│   ├── money.md         # paid, still to pay, owed back, share, kept (100%)
│   ├── emails.md
│   └── routes.md        # storefront pages and handlers
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
apps/backend/src/
├── modules/
│   ├── paymob/                  # the payment provider (R1): service, client, HMAC
│   ├── payment-request/         # D31 (phase 3)
│   └── order-refund/            # D32 (phase 4)
├── links/                       # payment_request ↔ order, ↔ payment collection; order_refund ↔ order
├── api/
│   ├── hooks/paymob/route.ts    # the notice (contracts/paymob.md)
│   ├── store/carts/[id]/place/  # changed: online
│   ├── store/carts/[id]/payment/        # GET state, POST release
│   ├── store/payment-requests/[id]/[key]/   # phase 3
│   ├── admin/orders/[id]/payments/      # record, remove (phase 2)
│   ├── admin/orders/[id]/payment-requests/  # phase 3
│   ├── admin/orders/[id]/refunds/       # phase 4
│   ├── admin/orders/[id]/cancel-paid/   # phase 4
│   └── middlewares.ts           # Medusa routes closed
├── workflows/
│   ├── payment-hold/            # hold, release (D33)
│   ├── confirm-paymob/          # a notice's outcomes (R5)
│   ├── record-payment/, remove-payment/, request-payment/
│   ├── refund/, cancel-paid-order/
│   └── place-order/             # 003's, the session's provider chosen by the caller
├── lib/order-money.ts           # contracts/money.md (100%)
├── jobs/paymob-inquiry.ts, payment-requests-expire.ts
├── subscribers/, emails/        # new emails (contracts/emails.md)
└── admin/widgets/casamia-order/ # the panel's "Payments" part

apps/storefront/src/
├── app/[locale]/checkout/       # "How would you like to pay?", the open payment note
├── app/[locale]/checkout/paying/
├── app/[locale]/pay/[id]/[key]/ (and /done)   # phase 3
├── app/[locale]/orders/…        # the "Payment" part
└── app/api/checkout/…, app/api/pay/…

tools/paymob-stand-in/           # contracts/paymob.md, the stand-in
```

**Structure Decision**: the existing monorepo; the backend gains one provider module, two small
modules and their routes and workflows; the storefront gains the paying and pay pages; the
stand-in is a tool beside the apps, never imported by them.

## Phases (one PR each, as 001 to 003)

| Phase | What | User stories | Needs |
|---|---|---|---|
| 1 | Paying online at checkout: the provider, the stand-in, `/hooks/paymob`, the hold (D33), "Pay online", the paying page, "Order placed" paid, the inquiry job, owed back for payments made twice, the order page's paid line | US1, US5 (part) | Samples for the checkout, paying page and email; Adel's test keys for step 8 of the quickstart (the rest runs on the stand-in) |
| 2 | Payments the team records: record, remove, cash at delivery, the panel's and the order page's payments, "Payment received", Medusa's capture and mark-paid closed | US3, US5 (part) | Samples for the panel part and the order page's payment part |
| 3 | Asking for a payment: `payment_request`, "Request payment", "Send on WhatsApp", "Copy link", the pay page, its emails, the expiry job, the two settings | US2, US5 (part) | Samples for the panel step, pay page, email and WhatsApp message |
| 4 | Refunds and cancelling paid orders: `order_refund`, refunds through Paymob or bank transfer, given back, the cancel with what is kept, Medusa's refund and paid-order cancel closed, the refund emails | US4, US5 (part) | Samples for the refund step, the cancel step and the emails |
| 5 | Polish and staging: accessibility, keyboard, speed checks, the deploy tests with the stand-in, staging with the test keys (on Adel's word), Adel's review | all | Adel's word for staging |

## Complexity Tracking

None.

## Decided and open

**Decided** (spec, Clarifications): the order is placed only once Paymob confirms (A); the payment
link by email and the team's own WhatsApp (A).

**Approved by Adel, 24 Dec 2026** (https://claude.ai/artifact/EruRyVdBqBBsXi6T4mVSBq): the data
model D29–D35 with the recommended options (D30 A, D31 A, D32 A, D33 A); the spec corrections to
SC-004 (money given back and on its way back) and FR-012 (only money beyond what the order costs is
flagged; a payment started before its link ended counts); the edge case of D33 A.

**Waiting for Adel**: Paymob test keys (needed from phase 1's step 8 of the quickstart; everything
else runs on the stand-in).

**Defaults taken for the clarify step's open points** (Adel may change them in their phase):
- a return page still waiting after 2 minutes says the shopper will be emailed, the bag kept (R6);
- cash recorded at delivery is in "Order delivered", not a separate email (R12).

**Still open from earlier features, not part of this plan**: stock below zero (003 review);
T152 and 002's staging review; Resend with the domain.
