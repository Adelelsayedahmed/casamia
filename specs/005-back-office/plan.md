# Implementation Plan: Back office

**Branch**: `005-back-office` (each phase on its own branch and PR) | **Date**: 2026-12-26 |
**Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-back-office/spec.md`

## Summary

The team runs the shop from the back office: each person with their own account and role, orders
moving through the workshop to an agreed delivery day, consultations booked on the site, the
homepage's words and photos, returns, and the owner's reports. Approach (`research.md`):

- **Roles of our own**: a `staff_member` row per person and one check on every admin route, closed
  unless listed. Medusa's own roles module needs a paid licence, so it is not used (R1).
- **The menu follows the role** through the permission answers Medusa's dashboard already asks for;
  tried in a browser on 26 Dec 2026 (R2).
- **Invitations and passwords are Medusa's**, with Casamia's emails and a 15-minute pause after five
  wrong passwords (R3).
- **One progress row beside each order** holds its stage, due day and delivery; delivered and
  cancelled stay Medusa's (R4). What the customer was told about each piece is kept on the order (R5).
- **One log of who did what** serves the order's timeline and FR-021 (R6).
- **Consultations** are kept before the thank-you shows; the days and times come from the backend, and
  a full time can't be confirmed twice (R7).
- **The homepage reads the same shapes as today** from the back office, starting with today's words
  and photos (R8).
- **Returns are ours, their refunds are 004's**; the return lowers what the order costs, so an order
  not paid in full stays right (R9). What a cancelled order may keep now follows its stage (R10).
- **Reports are worked out when asked for** and store nothing (R11).

**The data model** (`data-model.md`, D36–D43) was approved by Adel on 26 Dec 2026, the recommended
option in each (https://claude.ai/artifact/5RwFadymLWxXwFgey89nup), with one correction written
into the spec (FR-020: the link for a new password works for 15 minutes, not 30).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict) on Node 24.23.0 LTS, unchanged.

**Primary Dependencies**:
- **Unchanged**: Next.js 16.5.1, React 19.3.1, next-intl 4.16.3, Tailwind CSS 4.3.5, zod 4.6.7
  (storefront); Medusa 2.23.2, `@medusajs/ui` 4.3.2, nodemailer, React Email (backend).
- **New**: no package from outside. One small workspace package, `packages/site-content` (the
  content's schema and starting words, moved out of the storefront so both apps check the same
  rules), built like `@casamia/phone`. Its zod is 4.6.7, already installed.
- **Not used**: `@medusajs/rbac` and `@medusajs/audit` (enterprise licence).

**Storage**: PostgreSQL 17, six new tables (D36, D37, D38, D40, D41, D42) and one changed (D43);
Redis 8 (locks, limits, events), unchanged; R2 for the homepage's photos, as for products.

**Testing**: as 004: Jest (backend unit and HTTP integration), Vitest (storefront), Playwright with
axe (English and Arabic, 375/768/1440/2560 px; the back office at 390 px and desktop). Money code
(`contracts/money.md`) and the role check at 100%; everything else ≥ 99%.

**Target Platform**: unchanged (Docker Compose; the Oracle A1 server in Jeddah for staging).

**Project Type**: web application (pnpm monorepo: `apps/backend`, `apps/storefront`, `packages/*`,
`tools/*`).

**Performance Goals**: SC-003 (emails within 2 minutes), SC-006 (content on the site within 5
minutes), SC-009 (a month of 1,000 orders under 3 seconds). The role check adds one indexed read to
each admin request.

**Constraints**: customers' details never reach the Workshop role, in any answer; no code from
Medusa's paid modules; free hosting only; the homepage's design stays in the code.

**Scale/Scope**: a team of about ten, tens of orders a day, at most a few consultations a day; 7 new
back office pages, 1 new and 5 changed storefront pages, 14 new emails and one changed, 6 modules.

## Constitution Check

*GATE: passed before research; re-checked after the design below.*

| Principle | How this plan meets it |
|---|---|
| I. The backend owns every business rule | Stages, due days, full times, what can be returned and every amount are the backend's; the pages show them. The booking days and times move from the storefront to the backend |
| II. Paid in full, confirmed safely | Nothing changes in how money comes in. Returns refund the way the money came, by the Owner only; what a cancelled order keeps follows its stage |
| III. Bilingual, right to left | Every customer page and email in English and Arabic; content needs both languages to be saved; the back office stays in English and shows Arabic text right to left |
| IV. Quiet luxury, the approved design | Each new page, state, panel part and email is picked by Adel from samples in its phase; the homepage's look doesn't change (SC-007) |
| V. Thoroughly tested | Money and the role check at 100%; every route against every role; "twice at once" for stages, bookings, returns and content; no test-only code |
| VI. Simple and portable | Medusa's own accounts, invitations, stock and files; six one-table modules; no new outside package or service |
| Security | Closed by default; the role read on every request; an off account refused at once; the notifications list closed to Sales, as it holds password links; limits on bookings and wrong passwords |
| Data Model Decisions | D36–D43 shown to Adel with options before any migration |
| Development workflow | One phase per PR; CI green before merge; staging only on Adel's word |

No violations; Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/005-back-office/
├── spec.md, checklists/requirements.md
├── plan.md              # this file
├── research.md          # R1–R12
├── data-model.md        # D36–D43 (approved 26 Dec 2026)
├── quickstart.md        # checks, phase by phase
├── contracts/
│   ├── access.md        # who may do what, the menu's names, closed routes
│   ├── admin-api.md     # team, stages, deliveries, consultations, content, returns, reports
│   ├── store-api.md     # the order view, returns, consultations, homepage content
│   ├── money.md         # returns, what is kept, reports (100%)
│   ├── emails.md
│   └── routes.md        # the site's and the back office's pages
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
apps/backend/src/
├── modules/  staff/, team-change/, order-progress/, consultation/, site-content/, return-request/
├── links/    order-progress ↔ order, return-request ↔ order
├── api/
│   ├── checks/staff.ts, sign-in-pause.ts, invited-email.ts      # phase 1
│   ├── rbac/me/permissions/route.ts, admin/team/                # phase 1
│   ├── admin/orders/[id]/stage/, admin/workshop/, admin/order-stages/    # phase 2
│   ├── admin/orders/[id]/delivery/, admin/deliveries/           # phase 3
│   ├── admin/consultations/, store/consultations/               # phase 4
│   ├── admin/site-content/, store/site-content/                 # phase 5
│   ├── admin/returns/, admin/orders/[id]/returns/, store/order-pages/[id]/[key]/returns/    # phase 6
│   └── admin/reports/                                           # phase 7
├── lib/      access.ts (100%), order-stages.ts, consultation-times.ts,
│             return-rules.ts (100%), order-money.ts (changed, 100%), reports.ts (100%)
├── workflows/  one folder for each change above; place-order and cancel-paid-order changed
├── subscribers/, emails/        # contracts/emails.md
└── admin/routes/, admin/widgets/    # contracts/routes.md; the "Casamia order" panel gains its parts

packages/site-content/           # schema.ts and starting words (phase 5), from the storefront

apps/storefront/src/
├── content/source.ts            # reads the backend, with a saved copy (phase 5)
├── components/booking/          # the backend's times, sending (phase 4)
├── app/[locale]/orders/[id]/[key]/ and account/orders/[id]/     # steps, delivery, return/
├── app/[locale]/checkout/, products/    # "arrive together", what can be returned
└── app/api/booking/, app/api/orders/[id]/[key]/returns/, app/api/account/orders/[id]/returns/
```

**Structure Decision**: the existing monorepo. The back office is Medusa's dashboard with our pages
in it, as today; no second admin app.

## Phases (one PR each, as 001 to 004)

| Phase | What | User stories | Needs |
|---|---|---|---|
| 1 | Staff accounts and roles: `staff_member`, `team_change`, the check on every admin route, the menu, the Team page, invitation and password emails, the pause after five wrong passwords | US3 | Samples: the Team page, the two emails, what a refused person sees |
| 2 | Workshop stages: `order_progress`, what a line was sold as, moves and the timeline, the Workshop list, orders by stage, the customer's steps, "arrive together", two emails, what a cancelled order may keep | US1 | Samples: the Workshop list, the panel's stage part, the order page's steps, the emails |
| 3 | Deliveries: the day, hours and who delivers, the Deliveries page, the printed day, the email, the order page | US2 | Samples: the panel's delivery part, the page, the sheet, the email |
| 4 | Consultations: `consultation`, the drawer's times and sending, the list and calendar, how many at once, the emails and WhatsApp | US4 | Samples: the page, the drawer's full and failed states, the emails |
| 5 | Homepage content: `site_content`, `packages/site-content`, the content page, the storefront reading it | US5 | Samples: the content page |
| 6 | Returns: `return_request`, asking on the order page, the team's steps, settling and refunding, stock, what product pages and checkout say, the emails | US6 | Samples: the request, the panel's return part, the notes, the emails |
| 7 | Reports and their download | US7 | Samples: the page |
| 8 | Polish and staging: accessibility, keyboard, speed, staging, Adel's review | all | Adel's word for staging |

**Staff accounts come first**, although the spec tells the stages first: with the check in place,
each later page is built with its role from the start, and the timeline can name who moved an order.
Phases 2 to 7 need phase 1; phases 3 and 6 also need phase 2 (the progress row and what a line was
sold as). Phases 4, 5 and 7 can move if Adel wants one sooner, but a report counts returns only once
phase 6 exists.

## Complexity Tracking

None.

## Decided and open

**Decided** (spec, Clarifications, 26 Dec 2026): what can be returned and until when; who refunds;
one delivery per order; Sales and the stock; passwords only; several consultations at once; the
customer pays the trip back after a change of mind.

**Approved by Adel, 26 Dec 2026** (https://claude.ai/artifact/5RwFadymLWxXwFgey89nup): the data
model D36–D43 with the recommended options (D36 A, D37 A, D38 A, D41 A, D42 A) and FR-020's
correction.

**Waiting for Adel**, in each phase: the looks, and
which new texts are editable (`docs/content-model.md`).

**Defaults taken** (Adel may change them in their phase):
- a person switched off is never deleted, so the history keeps their name;
- a return the team starts by hand is accepted at once;
- removing a delivery day sends no email (the team calls);
- Workshop, asked to start an order whose requested payment is unpaid, is told to ask Sales, without
  the amount.

**Before launch, not part of this plan**: Adel's lawyer on returns (standard sizes made to order, the
trip back); the Paymob test keys and Adel's review of 004 on staging; Resend with the domain.
