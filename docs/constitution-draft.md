# Casamia Constitution

## Core Principles

### I. The Backend Owns Every Business Rule

All commerce logic lives in the Medusa backend (`apps/backend`): prices, custom-size pricing,
deposits, order statuses, delivery fees, Paymob calls, courier calls and notifications.

- The storefront (`apps/storefront`) and admin extensions MUST NOT call Paymob, couriers or the
  database directly. They talk only to the Medusa Store and Admin APIs.
- A price, deposit or fee shown to a customer MUST be computed by the backend, never recomputed
  independently in the browser. The storefront MAY show a preview, but the backend value wins.
- Custom behaviour is built as Medusa modules, workflows, subscribers, API routes and admin
  widgets, not by patching Medusa core.

Rationale: one place for rules means one place to test them and no drift between surfaces.

### II. Review Before Money

Casamia makes furniture to order, so the default order is a request that an admin reviews.

- Furniture checkout MUST create an order request. The customer MAY pay the deposit online at
  checkout, or send the request and pay after review.
- Ready-to-ship items (stock above zero, e.g. textiles, decor) are paid at checkout.
- A payment is confirmed ONLY by an HMAC-verified Paymob webhook (or a manual payment an admin
  records). A customer return page MUST NOT mark anything paid.
- No card data ever touches Casamia servers; all card entry happens on Paymob.
- Every payment (deposit, balance, ready-to-ship, refund) MUST be linked to its order.

Rationale: protects the customer and the workshop, and keeps PCI scope with Paymob.

### III. Bilingual and Right-to-Left From Day One

The site serves English and Arabic equally.

- Every customer-facing route lives under `/en/...` and `/ar/...`; `<html dir>` switches to `rtl`
  for Arabic.
- No user-facing string is hard-coded in a component; all copy comes from message files or from
  translated content in Medusa.
- Layout uses CSS logical properties (`ms-`, `pe-`, `inset-inline-*`), never left/right, so one
  stylesheet serves both directions.
- Currency is EGP only, formatted per locale ("EGP 68,000" / "68,000 ج.م").

Rationale: retrofitting Arabic and RTL later is far more expensive than building it in.

### IV. Quiet Luxury, True to the Approved Design

The storefront MUST match the approved homepage mockup (`design/homepage-mockup.html`): its
tokens (paper `#f3efe9`, ink `#1d1b18`), type pairing, spacing, photo-led layouts and captions.

- New sections reuse the existing grammar (head row + photo grid + captions). No icon trust
  strips, label-plus-giant-title in every section, or other templated "AI-generated" patterns.
- Motion is quiet: slow fades, gentle zoom, soft parallax. The sale banner is the one place for
  livelier cinematic motion. Everything respects `prefers-reduced-motion`.
- Copy never mentions Cairo in the brand. Say "our own workshop"; Egypt appears only for delivery.
- Mockup photos (Unsplash/Pinterest) are placeholders and MUST be replaced before launch.

Rationale: the brand is the product; an off-brand page costs more than a missing feature.

### V. Tested Money Paths

Code that decides an amount of money or an order status MUST have automated tests before merge:
custom-size pricing, deposit calculation, delivery-zone fees, Paymob webhook HMAC verification
and the order status machine. Other code is tested where it pays off; type checks and lint are
required everywhere.

Rationale: mistakes in these paths cost real money and customer trust.

### VI. Simple and Portable

- The whole store runs from one `docker-compose.yml` and one `.env`. Nothing depends on an
  Oracle-only (or any single-host) service; images and uploads live in S3-compatible storage (R2).
- Container images are built for both `linux/arm64` and `linux/amd64`.
- Prefer Medusa built-ins over new services. No search server, microservice or extra database
  until the ~100-product catalogue proves it needs one (YAGNI).
- Dependencies are pinned to exact versions.

Rationale: a small team (one engineer) must be able to run, move and understand everything.

## Security, Performance and Accessibility

- Secrets live only in environment variables; `.env` files are never committed (only
  `.env.example`).
- Webhooks are verified (Paymob HMAC) and idempotent.
- Customer data (phone, address) is visible to staff only according to their role
  (owner, sales, workshop).
- Largest Contentful Paint under 2.5 s on a mid-range phone over 4G; images served as AVIF/WebP at
  the right size; the hero slideshow loads only its first photo up front.
- WCAG 2.2 AA intent: keyboard use, visible focus, alt text on every product photo,
  reduced motion.
- SEO: server-rendered pages, product structured data, per-language sitemaps, hreflang.

## Development Workflow

- Work follows Spec Kit: constitution → specify → plan → tasks → implement. Each feature has its
  own folder under `specs/` and its own branch.
- Changes land through small pull requests that the owner (Adel) reviews and merges. Nobody merges
  their own PR without the owner's OK.
- CI MUST pass before merge: install, lint, type check, tests, and both app builds.
- TypeScript strict mode everywhere; pnpm workspaces monorepo (`apps/storefront`, `apps/backend`,
  `packages/*`).
- Open business questions are recorded in the spec as `[NEEDS CLARIFICATION]` and asked one at a
  time; code does not guess at money rules.

## Governance

This constitution overrides other practices in this repository. Every PR review checks compliance
with it; any deviation is written down in the plan's Complexity Tracking table with the reason.

Amendments are made by PR that edits this file, states the version bump and why, and updates any
dependent spec, plan or template. Versioning is semantic: MAJOR for removing or redefining a
principle, MINOR for a new principle or materially expanded guidance, PATCH for wording.

Runtime guidance for coding agents lives in `CLAUDE.md`.

**Version**: 1.0.0 | **Ratified**: 2026-12-05 | **Last Amended**: 2026-12-05
