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
Adel approves it. Stack and versions:
`docs/decisions.md`. Design: `docs/homepage-design.md` + `design/homepage-mockup.html`.

---

## Phase 1 – Monorepo skeleton and CI

**Scope**
- pnpm workspaces: `apps/storefront`, `apps/backend`, `packages/tsconfig`, `packages/design-tokens`
  (empty placeholders except configs).
- Node 22 LTS pinned (`.node-version`, `engines`), exact dependency versions.
- Shared strict `tsconfig.base.json`, ESLint (flat config), Prettier, `.editorconfig`.
- `.gitignore`, `.env.example` (empty sections for later phases).
- GitHub Actions `ci.yml` on pull requests: install (cached), lint, typecheck, test, build.
- Root scripts: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

**Done when**
- `pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build` passes locally.
- The PR shows a green CI run.

**Not in this phase:** Medusa, Next.js, Docker.

---

## Phase 2 – Medusa backend and Egypt seed

**Scope**
- Medusa 2.23.2 in `apps/backend` (scaffolded, then trimmed), Node ≥ 22.22.
- `docker-compose.dev.yml` at the root: Postgres 16 + Redis 7 only (apps run with `pnpm dev`).
- Redis modules for cache, events, workflows and locking when `REDIS_URL` is set.
- Idempotent seed script (`pnpm --filter backend seed`): store with EGP, sales channel
  "Casamia web", publishable API key, region Egypt, stock location "Workshop", fulfillment set
  with the 27 governorates as service zones (EN + AR names), 7 top-level categories (living,
  bedroom, dining, outdoor, storage, textiles, decor; AR names in metadata), owner admin from
  `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- Integration test: seed runs twice without duplicates; Store API lists the 7 categories.
- CI gets Postgres and Redis service containers.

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
  footer (columns, big wordmark, payment badges), floating WhatsApp button (number from env).
- All copy in `messages/en.json` and `messages/ar.json` (Arabic drafted, Adel reviews).
- Branded 404 and "coming soon" page for links to pages not built yet.
- Homepage route renders the shell with an empty main area.

**Done when**
- Adel approves the header, footer and phone menu. `/en` and `/ar` work at 375, 768, 1440 and 2560 px,
  Arabic mirrored correctly, language switch keeps the page.

---

## Phase 4 – Homepage part 1

**Scope** (sections, copy and order from `docs/homepage-design.md`; details may improve with Adel's OK)
- Hero: full-screen cross-fading slideshow, caption, two-line serif line, 01/04 counter; first
  image `priority`, others lazy.
- Sale banner: cinematic 3-photo slideshow, inset → full-bleed on scroll, lines rise in,
  counter and bars.
- Rooms (4 cards), Storage (2), Textiles & Decor (2), Picked for you (4 product cards with
  prices formatted per locale: "EGP 48,000" / "48,000 ج.م").
- Content comes from one typed file `src/content/home.ts` (later replaced by the admin content
  page). Placeholder photos from `design/img` copied to `public/img`.

**Done when**
- Adel approves these sections on desktop and phone, in both languages.

---

## Phase 5 – Homepage part 2 and backend connection

**Scope**
- Made-to-measure banner (photo + one line only), designer spread with quote and "Book a free
  consultation" button.
- Booking drawer (questions and copy as in the mockup); submitting shows the thank-you state
  and sends nothing yet.
- Showroom section (title, line, 16:9 photo, Address | Opening hours from env/messages).
- `prefers-reduced-motion`: no slideshow, zoom or parallax anywhere.
- Medusa JS SDK client; footer/nav category list read from the Store API (cached 5 min), silent
  fallback if the backend is down.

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
- `deploy/Caddyfile`: automatic HTTPS for the site, `admin.` and `api.` hosts from env (temporary
  `sslip.io` hostname until the domain exists).
- Backup container: nightly `pg_dump | gzip` to R2 (S3 API), delete after 30 days; restore script.
- `deploy/.env.example` documenting every variable.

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
- `deploy/README.md`: create the Oracle Always Free A1 instance, install Docker, firewall ports
  80/443, copy `deploy/` + `.env`, pull and start, restore a backup, move to another host in
  under an hour.

**Done when**
- Images for both CPU types appear in GHCR after merge, and the staging server shows the site
  over HTTPS.

---

## After feature 001

Next features, each with its own `/speckit-specify` and its own phases: 002 catalogue, 003 cart
and order requests, 004 Paymob payments, 005 back office, 006 launch prep.
