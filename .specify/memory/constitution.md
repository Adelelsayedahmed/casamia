# Casamia Constitution

## Core Principles

### I. The Backend Owns Every Business Rule

All commerce logic lives in the Medusa backend (`apps/backend`): prices, custom-size pricing,
payment amounts, order statuses, delivery fees, Paymob calls, courier calls and notifications.

- The storefront (`apps/storefront`) and admin extensions MUST NOT call Paymob, couriers or the
  database directly. They talk only to the Medusa Store and Admin APIs.
- A price, payment amount or fee shown to a customer MUST be computed by the backend. The
  storefront MAY show a preview, but the backend value is the one stored and charged.
- Custom behaviour is built as Medusa modules, workflows, subscribers, API routes and admin
  widgets, never by patching Medusa core.
- A business rule that is not decided yet (currently the delivery fee rule) MUST be built as
  configuration, e.g. fees per governorate zone for all 27 governorates, never as a hard-coded
  guess.

Rationale: one place for rules means one place to test them and no drift between surfaces.

### II. Paid in Full, Confirmed Safely

Checkout follows ariika.com (Adel, 13 Dec 2026): every product, made to order or ready to ship,
is paid in full, with no deposit and no admin review before paying.

- Checkout offers "Pay online" (through Paymob) or "Cash on delivery" for every product; the
  customer pays the full price either way.
- The team MAY ask a cash-on-delivery customer for a payment before the order proceeds, with
  "Request payment" on the order. The team decides each order (custom sizes included). The amount
  is 30% by default, a store setting the team MAY change per order, and the order stores the
  amount asked for.
- A payment is confirmed ONLY by an HMAC-verified Paymob webhook, by Paymob's own answer to the
  backend's authenticated question about it (asked with the secret key, for when the webhook is
  lost; Adel, 24 Dec 2026), or by a payment that staff
  record (cash on delivery, showroom cash or card machine). A customer return page MUST NOT mark
  anything paid.
- No card data ever touches Casamia servers; all card entry happens on Paymob.
- Every payment (at checkout, asked for on a cash-on-delivery order, cash recorded on delivery,
  refund) MUST be linked to its order. Payment links are created from the order in the admin, not
  by hand in the Paymob dashboard.
- Every cancellation is a request the team reviews; nothing is cancelled automatically. Refunds go
  back the way the money came (Paymob to the same card or wallet; cash by bank transfer).

The confirmed money rules are:

- Custom SIZE only; no custom fabrics. Fabrics and finishes are always standard options from the
  shared fabric library.
- Custom sizes are size rules set up in the admin; each product picks one rule or none, never by
  category. Smaller than the smallest standard size keeps that size's price; bigger than the
  biggest scales its price.
  - Sofa: size = volume (length × width × height); between two standard sizes the price moves in
    a straight line. Example: 220×95×80 cm at EGP 68,000, custom 242×100×85 cm → EGP 83,658.
  - Mattress: size = area (width × length); between two standard sizes it takes the next
    standard size up; bigger than the biggest scales by area. Each side is 70–300 cm; outside
    that range no price is given.
- Every worked-out price (custom sizes, percentages) is rounded to the nearest whole pound
  (50 piasters up); the rounded amount is shown and charged.
- Prices, delivery fees included, include 14% VAT and the site says so; orders keep the exact
  VAT.

Rationale: one price, paid once and confirmed only by a trusted source, protects the customer and
the workshop, and keeps PCI scope with Paymob.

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

The storefront MUST follow the direction and style of the approved homepage mockup
(`design/homepage-mockup.html`, recorded in `docs/homepage-design.md`). It is a guide, not a
pixel-perfect spec: layouts may improve, but the feel, tokens, type and taste rules stay. Pages
not designed yet (product, category, cart, checkout) follow the same rules.

- Adel decides on design. In front-end work, before building a section or page, or changing the
  look in any visible way, the agent MUST show Adel the options (a short description, sketch or
  screenshot) and wait for his choice. It never settles a visual question on its own.
- Adel decides what is editable. For every text, image, link, promotion, price label or setting a
  front-end section shows, the agent MUST ask Adel: fixed in code, or editable from the admin?
  It records each answer in `docs/content-model.md`. Admin-editable items get both English and
  Arabic values and are read through one content layer, so the admin content page can take them
  over without changing the sections.

- Tokens live in one shared package: paper `#f3efe9`, paper2 `#ebe6de`, ink `#1d1b18`, mute
  `#716b64`, line `#d9d2c7`, ease `cubic-bezier(.22,.61,.36,1)`. Type is Cormorant Garamond
  (headings), Hanken Grotesk (text and UI) and IBM Plex Sans Arabic (Arabic). Content is capped
  at 1800 px.
- Airy and photo-led: lots of white space, little text, large real photos. No drawings or 3D
  renders.
- New sections reuse the page's own grammar: a head row (serif title, small underlined link) + a
  photo grid + short captions. Navigation uses words, not icons.
- These patterns MUST NOT appear: icon trust strips, list-style sections, a small label + giant
  title on every section, giant hero headlines, split text/photo blocks with rule lines,
  paragraphs of "about us" copy, Playfair Display, and a payment banner on the homepage (payment
  methods are small monochrome outlined badges in the footer).
- Motion is quiet: slow fades, gentle zoom on hover, soft parallax. The sale banner is the one
  place for livelier cinematic motion. Everything respects `prefers-reduced-motion`.
- Admins edit homepage content (hero slides, sale banner, top-bar lines, "Picked for you");
  section order and design stay in code.
- Brand copy never mentions Cairo: say "our own workshop"; Egypt appears only for delivery.
  Address and delivery data (e.g. the Cairo governorate in the address form) are not brand copy.
- Mockup photos (Unsplash/Pinterest) are placeholders and MUST be replaced by Casamia's own
  photoshoot before launch.

Rationale: the brand is the product; an off-brand page costs more than a missing feature.

### V. Thoroughly Tested

Code that decides an amount of money or an order status MUST have automated tests before merge:

- size-rule pricing: both methods (volume in a straight line, area to the next size up),
  smaller than the smallest and bigger than the biggest, the side limits, and rounding to the
  pound;
- payment amounts asked for (the 30% default and a per-order change) and the VAT shown;
- delivery-zone fees;
- Paymob webhook HMAC verification and idempotency;
- order status transitions (placed, paid online or cash on delivery → payment asked for → paid →
  in production → ready → delivered; the payment step only for a cash-on-delivery order the team
  asks to pay first; plus expiry and resend of unpaid payment links).

Beyond money paths, every phase ships many tests (Adel, 5 Dec 2026):

- Tests are written alongside or before the code they cover, in the same PR, and run in CI.
- Every user story and acceptance scenario has at least one automated test; edge cases and error
  paths (invalid input, backend down, duplicates, empty states) are tested, not only the happy
  path.
- Layers: unit (Vitest in the storefront and shared packages; Jest in the backend, because
  Medusa's test runners support only Jest, so the backend keeps one runner and one coverage
  report), backend integration (Medusa test runner with Postgres/Redis), end-to-end (Playwright,
  English and Arabic, phone and desktop widths), accessibility (axe).
- Coverage (lines, branches, functions and statements) is at least 99% overall and 100% on
  money paths, enforced by CI thresholds. Excluding a file from coverage (config, generated code)
  needs Adel's approval and a listed reason. Approved list (Adel, 5 Dec 2026): framework config
  files with no logic, generated output (`.next/`, `.medusa/`), type-only `*.d.ts` files, the
  test files themselves, and shell scripts (`deploy/backup/*.sh`, `apps/*/docker-entrypoint.sh`),
  which coverage tools cannot measure; their behaviour is covered by the integration tests in
  `deploy/tests`.
- No workarounds to make tests pass. The agent MUST NOT: skip, delete or weaken a test or
  assertion; change expected values to match wrong output; add `istanbul ignore`/`c8 ignore` or
  coverage exclusions; mock the code under test; add test-only branches or environment checks in
  production code; lower thresholds; or disable lint/type rules. When a test cannot pass honestly,
  the agent stops and asks Adel.
- A phase is not done, and its PR not mergeable, while any test fails or is skipped.

Type checks and lint are required everywhere.

Rationale: mistakes in these paths cost real money and customer trust.

### VI. Simple and Portable

- The whole store runs from one `docker-compose.yml` and one `.env` (caddy, storefront,
  medusa-server, medusa-worker, postgres, redis, backup). Nothing depends on an Oracle-only (or
  any single-host) service; images and uploads live in S3-compatible storage (Cloudflare R2).
- Moving host MUST stay a one-hour job: new server, copy the compose file and `.env`, restore the
  latest nightly backup (pg_dump to R2, kept 30 days), change DNS.
- GitHub Actions builds container images for both `linux/arm64` and `linux/amd64` and pushes
  them to GHCR. The server only pulls; nothing is built on it.
- Prefer Medusa built-ins over new services. No search server, microservice or extra database
  until the ~100-product catalogue proves it needs one (YAGNI). Casamia sells only its own
  products, so no multi-vendor or marketplace features.
- Dependencies are pinned to exact versions.

Rationale: a small team (one engineer) must be able to run, move and understand everything.

## Security, Performance and Accessibility

- Secrets live only in environment variables; `.env` files are never committed (only
  `.env.example`).
- Webhooks are verified (Paymob HMAC) and idempotent; Paymob's answer to the backend's own
  question is handled the same way, once, for the right order, amount and currency.
- Customer data (phone, address) is visible to staff only according to their role
  (owner, sales, workshop).
- Largest Contentful Paint under 2.5 s on a mid-range phone over 4G; images served as AVIF/WebP at
  the right size; the hero slideshow loads only its first photo up front.
- WCAG 2.2 AA intent: keyboard use, visible focus, alt text on every product photo,
  reduced motion.
- SEO: server-rendered pages, product structured data, per-language sitemaps, hreflang.

## Data Model Decisions

Adel decides the database design. Before adding or changing any data model (a Medusa module,
table, field, relation, index, metadata convention or migration), the agent MUST present the
proposed design (entities, fields with types, relations, constraints, and why) with options where
there is a real choice, and wait for Adel's approval. No migration is written before that.

## Development Workflow

- Work follows Spec Kit: constitution → specify → clarify → plan → tasks → analyze → implement.
  Adel runs each step; an agent does only the step asked for. Each feature has its own folder
  under `specs/` and its own branch.
- Changes land through small pull requests that the owner (Adel) reviews and merges. Nobody
  merges their own PR without the owner's OK.
- CI MUST pass before merge: install, lint, type check, tests, and both app builds.
- The stack is fixed by `docs/decisions.md` (Next.js App Router storefront, Medusa v2 backend,
  PostgreSQL, Redis, Tailwind CSS, Paymob, Cloudflare R2, Resend). Replacing a component needs
  Adel's decision recorded there first.
- TypeScript strict mode everywhere; pnpm workspaces monorepo (`apps/storefront`, `apps/backend`,
  `packages/*` for shared types and design tokens).
- Open business questions are recorded in the spec as `[NEEDS CLARIFICATION]` and asked one at a
  time, as options to pick from; code does not guess at money rules.

## Governance

This constitution overrides other practices in this repository. Every PR review checks compliance
with it; any deviation is written down in the plan's Complexity Tracking table with the reason.

Facts about the business come, in order of priority, from Adel's own words, `docs/decisions.md`,
`docs/tech-spec.md` and `docs/homepage-design.md` (with the mockup), then `docs/plan.md`. When a
newly confirmed decision conflicts with this constitution, the constitution is amended in the
same change.

Amendments are made by PR that edits this file, states the version bump and why, and updates any
dependent spec, plan or template. Versioning is semantic: MAJOR for removing or redefining a
principle, MINOR for a new principle or materially expanded guidance, PATCH for wording.

Runtime guidance for coding agents lives in `CLAUDE.md`.

**Version**: 2.1.0 | **Ratified**: 2026-12-05 | **Last Amended**: 2026-12-24

1.5.0 (5 Dec 2026): backend unit tests run on Jest (Medusa's runners need it); approved coverage
exclusion list added to principle V.
1.5.1 (5 Dec 2026): shell scripts added to the approved exclusion list; they are tested by the
deployment integration tests.
2.0.0 (15 Dec 2026): principle II redefined as "Paid in Full, Confirmed Safely" (checkout follows
Ariika: full payment online or cash on delivery, no deposit or review); the main-dimension
formula replaced by size rules; rounding to the pound and prices including 14% VAT added;
principles I and V brought in line (`docs/decisions.md`, 13–15 Dec 2026).
2.1.0 (24 Dec 2026): principle II and Security: Paymob's own answer to the backend's authenticated
question also confirms a payment, so a lost webhook never leaves a paid customer without an order
(Adel, option B, https://claude.ai/artifact/PnZmQZrtLZr6cn5Lf9pRYY; the practice Stripe documents).
The return page still marks nothing paid. Dependent: CLAUDE.md, feature 004's spec and plan.
