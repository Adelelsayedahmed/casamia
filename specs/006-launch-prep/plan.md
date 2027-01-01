# Implementation Plan: Launch prep

**Branch**: `006-launch-prep` (each phase on its own branch and PR) | **Date**: 2027-01-01 |
**Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-launch-prep/spec.md`

## Summary

The shop becomes ready to open: its policies exist and the owner edits them, an order states its terms,
visits are measured only with a yes, search engines and shared links read each page well, and a few
commands check, clear and move the shop. Approach (`research.md`):

- **Pages are parts** of the content 005 already keeps, with its editor, versions and saved copies (R1);
  their words are plain text with paragraphs, lists and links, never HTML (R2).
- **Every wording is kept** and an order remembers which one it was placed under (R3, D45, D46).
- **The law's list** is met where the customer meets it: Terms, checkout and the order's email (R4, R5).
- **Google and Meta load only after a yes**, through one small module that keeps them silent on every page
  for one customer; a purchase is counted where the order is placed (R6, R7).
- **Search data and previews** follow Google's and Meta's own documents, from what the pages show (R8).
- **Commands, not buttons**, for what is done once: each destructive one is a single database transaction,
  after a shown list, a typed yes and, for the trial, a backup (R9, R10).
- **One list of every kind of page** feeds the speed and accessibility checks (R11).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict) on Node 24.23.0 LTS, unchanged.

**Primary Dependencies**: unchanged; **no new package**. Google's and Meta's scripts come from their own
servers, in the visitor's browser, after a yes.

**Storage**: PostgreSQL, one new table (D45); R2 unchanged.

**Testing**: as 005: Jest (backend), Vitest (storefront, packages), Playwright with axe, the deploy tests. In
the browser tests Google and Meta are answered by the test itself, which keeps what was sent to them; no real
account is called. Erasing and clearing at 100% coverage, as they can't be undone; everything else ≥ 99%.

**Target Platform**: unchanged (Docker Compose on the Oracle A1 server).

**Project Type**: web application (pnpm monorepo).

**Performance Goals**: SC-002 (5 minutes), SC-009 (2.5 s with the notice and with measuring on).

**Constraints**: no private address or personal detail to Google or Meta; no secret printed; staging
untouched while Adel is away; free services only.

**Scale/Scope**: 9 pages in 2 languages, about 100 pieces, 4 commands, 1 new back office page.

## Constitution Check

*GATE: passed before research; re-checked after the design below.*

| Principle | How this plan meets it |
|---|---|
| I. The backend owns every business rule | Fees on the Delivery page are checkout's own answer; the rules in the words are tested against the code's constants |
| II. Paid in full, confirmed safely | No change to money. A purchase is counted only after the shop says the order is placed |
| III. Bilingual, right to left | Nine pages, notice, previews and email parts in both languages; a page can't be saved in one |
| IV. Quiet luxury, the approved design | Text pages in the shop's serif and white space, no icons or boxes; the notice is a quiet strip. Picks made while Adel is away, with screenshots for his review |
| V. Thoroughly tested | Tests first; clearing and erasing at 100%, against every table of the real database |
| VI. Simple and portable | No new service or package; the commands run from the same image; the move is settings and DNS |
| Security | Owner only for pages; no HTML from content; private pages say nothing to anyone; commands print no secret |
| Data Model Decisions | D44–D47 chosen while Adel is away, as he asked on 1 Jan 2027; listed in PR 1 for his review |
| Development workflow | One phase per PR, reviewed by a fresh eye, merged when all checks are green (Adel, 1 Jan 2027) |

No violations; Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/006-launch-prep/
├── spec.md, checklists/requirements.md, checklists/lawyer.md (phase 1)
├── plan.md, research.md (R1–R11), data-model.md (D44–D47), quickstart.md
├── contracts/  pages.md, measuring.md, search.md, commands.md
└── tasks.md
```

### Source Code (repository root)

```text
packages/site-content/src/
├── pages.ts           # the ten parts' rules; readText: paragraphs, lists, links
└── pages-start.ts     # the starting words, English and Arabic

apps/backend/src/
├── modules/site-content/            # + site_content_version
├── lib/site-content.ts              # the homepage's parts and the pages
├── api/store/site-pages/, api/admin/site-content/[part]/versions/[version]/
├── admin/routes/pages/, admin/lib/site-content/   # the editor of 005, used by both pages
├── emails/order-placed.tsx          # "Good to know" and the seller
└── scripts/  launch-check.ts, clear-trial.ts, move-photos.ts, person.ts
              with their work in lib/launch/ and lib/person/

apps/storefront/src/
├── app/[locale]/help/[page]/, privacy/, terms/
├── components/page/                 # InfoPage: the words, the fees, the seller, "Questions?"
├── components/consent/, lib/measure/
└── lib/seo.ts, lib/share.ts

deploy/  launch-check.sh, clear-trial.sh, move-photos.sh, person.sh, Caddyfile, README.md "Opening the shop"
docs/    photoshoot.md
tools/words/                         # the sheet of words
```

**Structure Decision**: the existing monorepo.

## Phases (one PR each)

| Phase | What | User stories |
|---|---|---|
| 1 | Pages and the seller's details: the parts, the words, the site's pages, the back office's "Pages", the lawyer's list | US1 |
| 2 | The order's terms: versions kept, the line at checkout, the email, the panel | US2 |
| 3 | Permission and measuring | US4 |
| 4 | Found and shared | US5 |
| 5 | Opening: the launch check, clearing the trial, moving the photos and the address, the steps | US3 |
| 6 | A person's data | US8 |
| 7 | The whole shop checked, the sheet of words, the list of photos, polish | US6, US7 |

Phase 2 needs 1. Phases 3, 4, 5 and 6 need only 1 and can be built in any order; 5 checks what 1 to 4 added.
Phase 7 is last.

## Complexity Tracking

None.

## Decided and open

**Decided while Adel was away** (1 Jan 2027; `docs/decisions.md`): the spec's five clarifications; D44–D47; the
looks and words of each phase, listed in its PR.

**Only Adel**: the lawyer's answers; the seller's details; the domain; Google, Meta, Resend and Paymob accounts;
the photoshoot; the logo; the words of the Arabic; opening the shop; staging.
