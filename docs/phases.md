# Feature 001 – Store foundation: 7 phases

Build the foundation in 7 small phases. Each phase is one branch and one pull request, ends in
something you can run, and is implemented in a fresh Claude Code session:

```
/speckit-implement Phase N only. Stop when Phase N is done, then commit, push and open a PR.
```

Do not start a phase until the previous phase's PR is merged.

**Design rule (phases 3–5):** the mockup sets the direction and style, not a 100% match. Before
building each section, show Adel how it will look (short description, sketch or screenshot, with
options where there is a real choice) and wait for his answer. A front-end phase is done only when
Adel approves it. The shop structure in `docs/decisions.md` (header words, groups, rooms and the
new homepage spots) is a starting proposal: Adel confirms or changes it from these samples, so
build it to change easily.

**Editable-content rule (phases 3–5):** for each section, list every text, image, link, promotion
and setting it shows and ask Adel which must be editable from the admin and which stay fixed in
code. Record the answers in `docs/content-model.md`. Until the admin content page exists (feature
005, back office), admin-editable items live in the typed content file behind one content layer,
in English and Arabic, ready to switch to the admin. If an item needs a new data model, the
database rule applies.

**Testing rule (every phase):** each phase ships many automated tests in the same PR, written
with or before the code, covering every "done when" item, edge cases and error paths. CI runs
them all; the PR is not mergeable while any test fails or is skipped. Coverage ≥ 99% (lines,
branches, functions, statements) and 100% on money paths, enforced in CI. No workarounds: never
skip, weaken or delete a test, change expected values to fit, add coverage-ignore comments or
exclusions, mock the code under test, or add test-only code paths. If a test can't pass honestly,
stop and ask Adel. The test lists below are the minimum, not the whole set.

**Database rule (every phase):** before creating or changing any data model (module, table, field,
relation, index, metadata convention, migration, or seed structure), show Adel the proposed design
with options and wait for his approval. In phase 2 this covers how governorates, categories
(groups and the rooms inside Furniture) and their Arabic names are stored. Stack and versions:
`docs/decisions.md`. Design: `docs/homepage-design.md` + `design/homepage-mockup.html`.

---

## Phase 1 – Monorepo skeleton and CI

**Scope**
- pnpm workspaces: `apps/storefront`, `apps/backend`, `packages/tsconfig`, `packages/design-tokens`
  (empty placeholders except configs).
- Node 24 LTS pinned (24.23.0 in `.node-version`, `engines` `>=24`), exact dependency versions.
- Shared strict `tsconfig.base.json`, ESLint (flat config), Prettier, `.editorconfig`.
- `.gitignore`, `.env.example` (empty sections for later phases).
- GitHub Actions `ci.yml` on pull requests: install (cached), lint, typecheck, test, build.
- Root scripts: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

**Done when**
- `pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build` passes locally.
- The PR shows a green CI run.

**Tests (minimum)**
- Test runners wired in every workspace (Vitest in the storefront and packages, Jest in the
  backend); a sample test per package runs in CI.
- CI fails on a lint error, a type error, a failing test and a failing build (prove each once
  with a throwaway commit or a script test).
- Workspace sanity test: every package builds and its `exports` resolve.
- Script test: the Node version check rejects Node < 24.

**Not in this phase:** Medusa, Next.js, Docker.

---

## Phase 2 – Medusa backend and Egypt seed

**Scope**
- Medusa 2.23.2 in `apps/backend` (scaffolded, then trimmed), on the pinned Node 24.
- `docker-compose.dev.yml` at the root: Postgres 16 + Redis 7 only (apps run with `pnpm dev`).
- Redis modules for cache, events, workflows and locking when `REDIS_URL` is set.
- Idempotent seed script (`pnpm --filter backend seed`): store with EGP, sales channel
  "Casamia web", publishable API key, region Egypt, stock location "Workshop", fulfillment set
  with the 27 governorates as service zones (EN + AR names), the 10 starting categories from the
  shop structure in `docs/decisions.md` (groups furniture, mattresses, tableware, textiles, decor;
  inside furniture the rooms living, bedroom, dining, entrance, outdoor; EN + AR names), owner
  admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. The categories are a starting set: keep them in one
  data list so a change after the design samples touches only that list and its tests.
- Integration test: seed runs twice without duplicates; Store API lists the 10 categories.
- CI gets Postgres and Redis service containers.

**Tests (minimum)**
- Seed: creates store/EGP, region Egypt, 27 governorates with correct ISO codes and Arabic names,
  10 categories (5 groups, 5 rooms under Furniture) with handles, parents, ranks and Arabic names,
  the owner admin, the publishable key.
- Seed is idempotent: running it 2 and 3 times leaves the same counts.
- Seed with existing partial data only adds what is missing.
- Seed fails clearly when `ADMIN_EMAIL` / `ADMIN_PASSWORD` are missing.
- Store API with the publishable key lists the 10 active categories in rank order; without the
  key it is rejected.
- Admin login works for the owner and fails with a wrong password.
- Backend boots with Redis modules when `REDIS_URL` is set and with in-memory modules when not.
- Unit tests for the governorate and category data files (no duplicates, all names present).

**Done when**
- `docker compose -f docker-compose.dev.yml up -d`, `pnpm --filter backend dev`, seed, then
  the admin at `http://localhost:9000/app` accepts the owner login and shows the region and
  categories.

---

## Phase 3 – Storefront shell (English and Arabic)

**Scope**
- Next.js 16.5 App Router in `apps/storefront`, React 19, Tailwind 4, next-intl.
- Routes under `/en` and `/ar`; `/` redirects by saved choice → browser language → English.
  `<html lang dir>` per locale; Arabic is RTL; only CSS logical properties (lint rule bans
  physical left/right classes).
- Fonts via `next/font`: Cormorant Garamond, Hanken Grotesk, IBM Plex Sans Arabic.
- Design tokens from the mockup in `packages/design-tokens` (paper, paper2, ink, mute, line,
  gutter 48/18 px, 1800 px cap, larger type ≥ 1800 px).
- Layout components: top bar (rotating lines), header (transparent over hero, solid on scroll,
  word navigation, العربية switch), phone menu (simple full-screen overlay in the same style),
  footer (newsletter box, columns, big wordmark, payment badges, a WhatsApp link with the number
  from the site content, editable in the admin; `docs/content-model.md`). No floating WhatsApp
  button (Adel, 13 Dec 2026).
- Header words to start: Furniture, Mattresses, Tableware, Textiles, Decor, Made to measure,
  Showroom, Sale (Adel picked "Made to measure" from design samples, 5 Dec 2026). The group
  words come from the categories in their order (from the content file until phase 5), never
  typed into the header. Before building, show Adel design samples of the header
  and its menus (for example how Furniture shows its rooms, and Bespoke vs Made to measure vs
  Custom); he picks the final words and layout.
- Newsletter box: checks the email and shows a thank-you; it saves and sends nothing until the
  first feature that sends email (currently 003).
- All copy in `messages/en.json` and `messages/ar.json` (Arabic drafted, Adel reviews).
- Branded 404 and "coming soon" page for links to pages not built yet.
- Homepage route renders the shell with an empty main area.

**Tests (minimum)**
- `/` redirects: saved cookie wins, then `Accept-Language` (ar → `/ar`, others → `/en`).
- Paths without a locale redirect to the same path with a locale; `/fr/...` gives the branded 404.
- `<html lang dir>` is `en`/`ltr` and `ar`/`rtl`.
- Language switch keeps the current path and sets the cookie.
- Every key in `en.json` exists in `ar.json` and vice versa; no empty strings.
- No brand copy contains "Cairo" (test over both message files).
- Lint rule rejects physical left/right classes (test with a fixture).
- Price/number formatter: "EGP 48,000" and "48,000 ج.م"; zero and large numbers.
- Header turns solid on scroll; phone menu opens, traps focus, closes on Esc and on link click.
- Header shows the group words in category order; 3 to 8 groups fit at 1440 and 2560 px without
  wrapping, and a renamed group shows its new name with no code change.
- Newsletter: empty or invalid email shows a message in both languages; a valid one shows the
  thank-you; no network request is sent.
- Top bar rotates lines and stops rotating with reduced motion.
- The footer's WhatsApp link goes to `wa.me/<number>`, the number from the site content (admin-editable, Adel 5 Dec 2026); hidden when it is empty. No floating WhatsApp button (Adel, 13 Dec 2026).
- Playwright at 375, 768, 1440 and 2560 px in both languages: no horizontal scroll, header and
  footer visible; axe finds no serious issues.

**Done when**
- Adel approves the header, footer and phone menu. `/en` and `/ar` work at 375, 768, 1440 and 2560 px,
  Arabic mirrored correctly, language switch keeps the page.

---

## Phase 4 – Homepage part 1

**Scope** (sections, copy and order from `docs/homepage-design.md`; details may improve with Adel's OK)
- Hero: full-screen cross-fading slideshow, caption, two-line serif line, 01/04 counter; first
  image `priority`, others lazy.
- Sale banner: cinematic 3-photo slideshow, inset → full-bleed on scroll, lines rise in,
  counter and bars. The end date is optional: when set and that day has ended (Egypt time), the
  banner and the top bar's sale line are removed; with no date both show, without date text.
- Rooms, Storage, Textiles & Decor, Picked for you (product cards with prices formatted per
  locale: "EGP 48,000" / "48,000 ج.م"). Card grids take ANY number of items (rooms and
  collections are added from the admin), so the layout must look right with 1 to 8 cards; show
  Adel how 3, 5 and 6 rooms look. Card captions say what a category holds (e.g. "Sofas,
  armchairs, TV units").
- Proposed new spots: a Mattresses banner (one photo, one line, a link) and "For the table"
  (tableware cards in the same grammar as Storage). Show Adel design samples first; he picks
  whether each stays and where (proposed: banner after Rooms, "For the table" after Storage).
- Content comes from one typed file `src/content/home.ts` (later replaced by the admin content
  page). Placeholder photos from `design/img` copied to `public/img`.

**Tests (minimum)**
- `home.ts` content is valid against its type and every image file exists.
- Hero: renders 4 slides, only the first has `priority`, counter shows 01/04, advances on the
  timer (fake timers), pauses when the tab is hidden, no slideshow with reduced motion.
- Sale banner: renders its 3 photos and copy; expands on scroll (Playwright); static with
  reduced motion.
- Sale end date (fake clock, Egypt time): on the end date the banner and the top-bar sale line
  show; the day after both are gone; with no date both show without date text.
- Rooms, Storage, Textiles & Decor, Picked for you, and the Mattresses banner and "For the
  table" if kept: correct number of cards, links, captions and formatted prices in both
  languages.
- Every image has alt text in both languages.
- Section order on the page matches `docs/homepage-design.md`.
- Playwright visual snapshots of each section at 375 and 1440 px in en and ar (baseline approved
  by Adel).
- Lighthouse/LCP check: hero image is the LCP element and loads under the budget on throttled
  mobile.

**Done when**
- Adel approves these sections on desktop and phone, in both languages.

---

## Phase 5 – Homepage part 2 and backend connection

**Scope**
- Made-to-measure banner (photo + one line only), designer spread with quote and "Book a free
  consultation" button.
- Booking drawer (questions and copy as in the mockup); submitting shows the thank-you state
  and sends nothing yet.
- Showroom section (title, line, 16:9 photo, Address | Opening hours from the site content,
  editable in the admin; `docs/content-model.md`).
- Customer reviews section (placement per Adel's choice in `docs/homepage-design.md`). Show Adel
  2–3 quiet, on-brand layout options first (no star-heavy widget look). Placeholder reviews in
  the content file until the reviews module exists (later feature); built so it can switch to
  approved reviews picked in the admin.
- `prefers-reduced-motion`: no slideshow, zoom or parallax anywhere.
- Medusa JS SDK client. The category sections (Rooms, Storage, Textiles & Decor, the
  Mattresses banner and "For the table"), the navigation and the footer read categories from
  the Store API (cached 5 min) instead of `home.ts`, so a category added in the admin appears
  without a code change. If the backend is down they use the last saved copy; with none, those
  cards and links are left out and the rest of the page shows. The storefront keeps no category
  list of its own. Storage follows the approved data model
  (`specs/001-store-foundation/data-model.md`): photos in a small `category_media` module with
  an admin upload widget, Arabic names through Medusa translations, homepage section in
  metadata, picked from a list in the widget. Collections and the "N pieces" counts wait for
  feature 002 (Adel, 11 Dec 2026).

**Tests (minimum)**
- Booking drawer: opens from every "Book a free consultation" link, closes on Esc/overlay/Close,
  traps focus; required fields (name, mobile: Egyptian +20 format, or another country's through
  the country code list, Adel, 12 Dec 2026) validated with messages in both languages; email
  optional but validated if given; submit shows the thank-you state; no network request is sent
  yet.
- Showroom: address and hours come from config; renders in both languages.
- Reviews section: renders 0, 1 and many reviews correctly (hidden when there are none),
  long text wraps, Arabic reviews render RTL, names/initials only (no phone or email shown).
- Reduced motion: no animation anywhere on the page (Playwright with emulated reduced motion).
- A category created in the admin (integration test through the Admin API)
  appears on the homepage, nav and footer; hiding or reordering it there changes the site; a
  deleted one disappears; one without a photo or Arabic name falls back gracefully.
- Categories from the backend: listed in rank order with Arabic names on `/ar`; cached. When
  the backend is down or slow (timeout): with a saved copy the page renders in full from it; with
  none, the category cards and links are left out and every other section shows;
  the failure is logged once.
- Full-page Playwright in en and ar at 375 and 1440 px; axe has no serious issues; keyboard-only
  walk through the whole page reaches every link and button with visible focus.

**Done when**
- Adel approves the whole homepage; with the backend stopped the page still renders; with
  reduced motion on nothing moves.

---

## Phase 6 – Production Docker

**Scope**
- Dockerfiles: storefront (Next standalone) and backend (one image, `server` or `worker` mode,
  admin only on server).
- `deploy/docker-compose.yml`: caddy, storefront, medusa-server, medusa-worker, postgres, redis,
  backup; named volumes; health checks.
- `deploy/Caddyfile`: automatic HTTPS for two hosts from env: the site, and the backend, which
  serves the admin at `/app` and the API (Adel, 13 Dec 2026, option B); temporary `sslip.io`
  hostnames until the domain exists.
- Backup container: nightly `pg_dump | gzip` to R2 (S3 API), delete after 30 days; restore script.
- Alerts (Adel, 13 Dec 2026): the backup pings a free outside check after each good run, which
  emails Adel when a run is missed; an outside uptime check watches the site and the backend.
- `deploy/.env.example` documenting every variable.

**Tests (minimum)**
- Both images build for amd64 and arm64 and start; containers run as non-root.
- Compose smoke test script: all services healthy; storefront 200; admin 200; Store API
  categories 200 through Caddy.
- Worker container does not serve the admin; server does.
- Backup script: produces a valid gzip dump, uploads to an S3-compatible test bucket (in CI:
  rclone's own S3 server, as MinIO no longer publishes images), deletes objects older than 30 days (test with back-dated objects), and the restore script
  restores into an empty database with the same row counts.
- Missing required env variables make the containers fail fast with a clear message.

**Done when**
- `docker compose -f deploy/docker-compose.yml up` on a laptop serves the storefront and admin
  through Caddy, and a manual backup run lands a file in the bucket.

---

## Phase 7 – Ship to staging

**Scope**
- GitHub Actions `images.yml` on push to `main`: buildx + QEMU, `linux/amd64,linux/arm64`, push
  `ghcr.io/<owner>/casamia-storefront` and `casamia-backend` tagged with SHA and `main`.
- Playwright tests: homepage in en and ar at 375 and 1440 px, language switch, reduced motion,
  axe accessibility audit (score ≥ 90). Added to CI.
- Staging is open to anyone with the link (no password), may show the placeholder photos, and
  tells search engines not to index it until launch.
- `deploy/README.md`: create the Oracle Always Free A1 instance, install Docker, firewall ports
  80/443, copy `deploy/` + `.env`, pull and start, restore a backup, move to another host in
  under an hour.

**Tests (minimum)**
- Image workflow runs on `main` only and tags with SHA and `main` (workflow lint, e.g.
  actionlint).
- Image manifest lists both `linux/amd64` and `linux/arm64`.
- The full Playwright + axe suite runs in CI against the built storefront and backend.
- Post-deploy smoke test script against the staging URL: HTTPS valid, `/en` and `/ar` 200,
  admin login page 200, security headers present, "do not index" signal present.

**Done when**
- Images for both CPU types appear in GHCR after merge, and the staging server shows the site
  over HTTPS.

---

## After feature 001

All of them are built (Jan 2027). Each has its own phases, tasks and choices in `specs/`: `002-catalogue`,
`003-cart-checkout`, `004-paymob-payments`, `005-back-office`, `006-launch-prep`. The tasks still open there are marked ⏸ and wait
for Adel: keys, accounts, the domain, the staging update and the reviews. The list below is how they were planned.

Next features, each with its own `/speckit-specify` and its own phases: 002 catalogue (includes
the product page with its full list of approved reviews), 003 cart
and checkout (the first feature that sends email, so it also makes the newsletter fully
work), 004 Paymob payments (with the "Request payment" button for cash-on-delivery orders:
question 14, review R1, Adel, 15 Dec 2026, option A), 005 back office, 006 launch prep. With
checkout following Ariika, 003 works on its own: orders land in Medusa's own Orders screen.

Launch features placed (review R6; Adel, 15 Dec 2026, https://claude.ai/artifact/5TLXoKLgnV6j8YP2et881b,
examples https://claude.ai/artifact/Je3z7kmcTLoia5sVMYG4yF):
- 002 catalogue: search filters (price, colour, material, size, in stock), recently viewed
  (kept in the browser), "Shop the look", fabric swatches as a small product.
- 003 cart and checkout: coupon codes, wishlist (signed-in customers), order tracking and order
  history.
- 005 back office: return requests (14 days); until then by phone or WhatsApp.
- 006 launch prep: privacy, terms, returns, warranty, payment and cancellation policy pages
  (the last two linked from the footer's Help column); cookie notice with GA4 and Meta
  Pixel (tracking only after "Accept").

**Open items from Adel's data model review (11 Dec 2026)**, kept here so they are not lost
(Adel, 13 Dec 2026). #12, the seed's owner step, was fixed in phase 5.
- **#1 VAT:** decided (Adel, 15 Dec 2026, question 11, option A): prices include 14% VAT and the
  site shows it (`docs/decisions.md`, Orders and money 10). Medusa's own settings, no new fields:
  an Egypt tax region with a 14% default rate, and EGP prices and delivery prices marked tax
  inclusive. Set up at the latest in 002, before any tax rate exists.
- **#3 Piasters:** decided (Adel, 15 Dec 2026, question 10, option A): every worked-out price is
  rounded to the nearest whole pound when it is worked out, and that amount is shown and charged
  (`docs/decisions.md`, Orders and money 9). The formatter keeps refusing piasters; the money
  code rounds first. Built with the first price the site works out (002/003).
- **#5 The seed brings back deleted items:** each run re-creates a starting category, zone or
  Arabic name the owner deleted. Decided (Adel, 13 Dec 2026, option B): the seed sets them up
  once per database; built in phase 6 (T216).
- **Order model (review R2):** decided (Adel, 13 Dec 2026, option A): an order is a real order
  from the start. Checkout follows ariika.com: the full price online or cash on delivery, no
  deposit and no review; for cash on delivery the team may ask for a payment first. See
  `decisions.md`, Orders and money. Built in 003 and 004. The constitution still describes the
  old flow (Adel amends it).
