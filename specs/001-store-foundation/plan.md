# Implementation Plan: Store Foundation

**Branch**: `001-store-foundation` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-store-foundation/spec.md`

## Summary

Phase 1 of the tech spec: a pnpm monorepo with a Medusa 2.23.2 backend and a Next.js 16.5
storefront, run by one `docker-compose.yml` and one `.env`. The storefront reproduces the approved
homepage in English and Arabic (right to left) from static, translated copy, with the mockup's
photos, tokens and quiet motion, plus "coming soon" pages for links to later features. Pages are
rendered on request, so the server's `.env` reaches them although images are built in CI. An
idempotent Egypt setup creates the store (EGP, prices including 14% VAT), the 27 governorates as
delivery zones, seven bilingual categories and the owner admin. GitHub Actions checks every pull
request (lint, types, tests, builds, a screenshot guard of the approved homepage, accessibility
and LCP) and publishes ARM and x86 images to GHCR. Staging runs on Oracle Cloud at a temporary
`sslip.io` address behind a shared password, with nightly backups to R2 and outside monitors that
email Adel. Details and choices are in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js 24 LTS; React 19 (with Next.js 16.5)

**Primary Dependencies**: Next.js 16.5 (App Router, standalone output), next-intl 4, Tailwind CSS
4; Medusa 2.23.2 (Translation Module, Redis event bus / workflow engine / locking / caching, S3
file provider); Caddy 2; pnpm workspaces. Exact versions pinned when installed.

**Storage**: PostgreSQL 16 (store data); Redis 7 (events, jobs, cache, locks); Cloudflare R2 via
the S3 API (media bucket for later uploads; private backup bucket)

**Testing**: Vitest (storefront and packages); Jest with `@medusajs/test-utils` (backend
integration); Playwright with `@axe-core/playwright` (e2e, screenshots, accessibility);
Lighthouse CI (LCP)

**Target Platform**: Linux containers for `linux/arm64` (Oracle Ampere A1, Ubuntu 24.04) and
`linux/amd64`; current evergreen browsers (Chrome, Safari iOS, Samsung Internet, Firefox, Edge)

**Project Type**: Web application: storefront + commerce backend + deployment stack in one
monorepo

**Performance Goals**: LCP under 2.5 s on Lighthouse's mobile profile (mid-range phone, slow 4G)
for `/en` and `/ar`; pull-request checks under 15 minutes; images published under 30 minutes

**Constraints**: One server with 2 OCPU / 12 GB RAM; one compose file and one `.env`; logical CSS
properties only; no "Cairo" in brand copy; staging password-protected and `noindex`; no secrets in
git; dependencies pinned exactly; the homepage must not depend on the backend

**Scale/Scope**: One homepage in 2 languages, ~30 "coming soon" paths, not-found pages; seed of 1
store, 1 region, 1 tax rate, 27 delivery zones, 7 categories, 1 owner; staging traffic only
(about 100 products arrive in phase 2)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / rule | How this plan complies | Pre | Post |
|---|---|---|---|
| I. Backend owns business rules | No prices are computed anywhere in this feature; homepage prices are placeholder copy, replaced by backend data in phase 2. Region, VAT and zones are created only by the backend's setup. The storefront never calls Paymob, couriers or the database. The undecided delivery fee rule stays configuration: zones exist without fees. | ✅ | ✅ |
| II. Review before money | No checkout or payment in scope. The top-bar payment line is rewritten so it is true for both furniture requests and ready-to-ship items (R20). | ✅ | ✅ |
| III. Bilingual and RTL | `/en` and `/ar` routes, `<html dir>`, every string in message files with a key-parity test, logical properties enforced by a test, EGP formatted per locale (R3, R4, R9). | ✅ | ✅ |
| IV. Quiet luxury, true to the design | Tokens in one package, mockup ported section by section, screenshot guard on every PR, refined copy approved by Adel, no-Cairo test, placeholder photos only on the password-locked staging (R4 to R7, R18, R20). New design (phone menu panel, coming-soon page) uses the page's grammar and needs Adel's approval. | ✅ | ✅ |
| V. Tested money paths | No money paths in this feature. The price formatter and the VAT-inclusive region and tax rate are still covered by unit and integration tests. | ✅ | ✅ |
| VI. Simple and portable | One compose file and one `.env`; R2 for uploads and backups; multi-arch images; the server only pulls; no extra services beyond the compose list in `docs/decisions.md` (the one-shot `medusa-setup` is the backend image run once to migrate and seed, not a new service); outside monitors are free SaaS reached by URL and swappable (R14 to R17). | ✅ | ✅ |
| Security, performance, accessibility | Secrets only in `.env`; staging behind a password; admin behind sign-in; LCP check in CI; axe in CI; hreflang and noindex (R10). Webhooks and staff roles are not in this feature. | ✅ | ✅ |
| Development workflow | Spec Kit flow followed; pull requests reviewed by Adel; CI required before merge; TypeScript strict; pnpm monorepo. **Action**: the `001-store-foundation` git branch does not exist yet (work is on `main`); create it before `/speckit-implement`. | ⚠️ | ⚠️ |

Result: **PASS**. The only open item is creating the feature branch, which is a workflow step,
not a design violation. Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-store-foundation/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R20
├── data-model.md        # Phase 1: setup records, copy, booking form, backups
├── quickstart.md        # Phase 1: validation guide
├── contracts/
│   ├── routes.md        # hosts, paths, redirects, health endpoints
│   ├── settings.md      # every .env key
│   ├── services.md      # compose services, commands, backup job
│   └── ci.md            # required checks, images, design guard
├── checklists/
│   └── requirements.md  # spec quality checklist
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
apps/
├── storefront/                     # Next.js 16.5
│   ├── Dockerfile
│   ├── next.config.ts
│   ├── messages/{en,ar}.json       # all copy (FR-015, FR-038)
│   ├── public/img/                 # mockup placeholder photos + PLACEHOLDER.md
│   ├── src/
│   │   ├── proxy.ts                # next-intl locale routing, no cookie
│   │   ├── i18n/{routing,request,navigation}.ts
│   │   ├── app/
│   │   │   ├── [locale]/
│   │   │   │   ├── layout.tsx      # <html lang dir>, fonts, top bar, header, footer
│   │   │   │   ├── page.tsx        # the homepage
│   │   │   │   ├── [...slug]/page.tsx   # coming soon or not found
│   │   │   │   └── not-found.tsx
│   │   │   ├── layout.tsx + not-found.tsx   # pass-through root + English fallback
│   │   │   ├── healthz/route.ts
│   │   │   └── robots.ts
│   │   ├── components/
│   │   │   ├── layout/             # TopBar, Header, MobileMenu, LanguageSwitch, Footer,
│   │   │   │                       # NewsletterForm, WhatsAppButton
│   │   │   ├── home/               # Hero, SaleBanner, Rooms, Storage, TextilesDecor,
│   │   │   │                       # PickedForYou, MadeToMeasure, Showroom
│   │   │   ├── booking/            # BookingProvider, BookingLink, BookingDrawer, DayPicker
│   │   │   ├── ComingSoon.tsx
│   │   │   ├── ui/                 # HeadRow, PhotoCard, UnderlineLink, Button
│   │   │   └── motion/             # useSlideshow, useReveal, useParallax, useHeaderSolid,
│   │   │                           # useSaleFrame, usePrefersReducedMotion
│   │   ├── lib/                    # format-price, egypt-mobile, booking-days,
│   │   │                           # planned-routes, site-settings
│   │   └── styles/{globals,home}.css
│   ├── tests/
│   │   ├── unit/                   # Vitest
│   │   ├── e2e/                    # Playwright: visual, a11y, behaviour
│   │   │   └── __screenshots__/    # approved references
│   │   └── mockup/compare.ts       # side-by-side report for first approval
│   ├── scripts/start-standalone.mjs # runs the standalone server as the image does
│   ├── playwright.config.ts
│   ├── lighthouserc.json
│   └── vitest.config.ts
└── backend/                        # Medusa 2.23.2
    ├── Dockerfile
    ├── medusa-config.ts
    ├── src/
    │   ├── scripts/setup-egypt.ts  # entry point for `medusa exec`
    │   └── setup/                  # store, region-tax, delivery-zones, categories, owner,
    │                               # translations (helper)
    ├── integration-tests/setup-egypt.spec.ts
    └── jest.config.js
packages/
├── design-tokens/                  # tokens.css (@theme) + tokens.ts
└── egypt/                          # governorates.ts, categories.ts (EN/AR) + unit tests
deploy/
├── Caddyfile
└── backup/                         # Dockerfile, backup.sh, restore.sh, list.sh, crontab,
                                    # healthcheck.sh
docs/runbook.md                     # first deploy, update, backup/restore, move, monitors
scripts/                            # check-pinned-deps.mjs, playwright-docker.sh
docker-compose.yml
.env.example
.dockerignore
.node-version
.npmrc                              # Medusa hoist patterns, save-exact
pnpm-workspace.yaml
package.json                        # packageManager, root scripts
tsconfig.base.json
eslint.config.mjs, prettier.config.mjs
.github/workflows/{ci,images,update-screenshots}.yml
```

**Structure Decision**: A pnpm monorepo, as fixed by the constitution: `apps/storefront` and
`apps/backend`, plus two small shared packages (`design-tokens` for Constitution IV and `egypt`
so governorate and category names exist once). Deployment files live in `deploy/` and the root
compose file; operational steps live in `docs/runbook.md`.

## Complexity Tracking

No constitution violations to justify.
