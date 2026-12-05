# Quickstart: Validate the Store Foundation

How to prove each user story works end to end. Exact settings are in
[contracts/settings.md](contracts/settings.md), services and commands in
[contracts/services.md](contracts/services.md), routes in [contracts/routes.md](contracts/routes.md)
and checks in [contracts/ci.md](contracts/ci.md).

## Prerequisites

- A machine with Docker Engine and the Compose plugin (ARM or x86).
- Node.js 24 LTS and pnpm (version from `packageManager`, via `corepack enable`), for development
  and tests only.
- For staging: the Oracle Cloud instance (Ubuntu 24.04, Ampere A1), an R2 account with two
  buckets and one API token, an UptimeRobot account, a Healthchecks.io account, and GHCR read
  access on the server.

## 1. Whole store from one command (Story 4, SC-007)

1. `cp .env.example .env`, fill it in with `SITE_HOST=localhost`.
2. `docker compose up -d --build`, and time it.
3. `docker compose ps`: every service is `healthy`, and `medusa-setup` exited with 0.
4. Open `https://localhost` (accept Caddy's local certificate), give the shared password: the
   homepage opens. Open `https://admin.localhost`: the admin sign-in opens.
5. `docker compose restart` and reboot the machine: everything comes back by itself; the owner can
   still sign in (data survived).

Expected: under 15 minutes from step 2 to step 4 on a clean machine.

## 2. English homepage (Story 1, SC-001, SC-003 to SC-006)

1. `pnpm install`, then `pnpm --filter storefront compare:mockup`. Open the report in
   `apps/storefront/test-results/mockup/`: mockup and homepage side by side at 390, 1440 and
   2560 px.
2. In a browser at `/en`: the hero changes about every 8 s and the counter goes 01 → 02; the header
   turns solid and the WhatsApp button appears after the hero; the sale banner frame widens as it
   scrolls in; cards fade in; photos zoom gently on hover.
3. Turn on "reduce motion" in the OS: reload, no slideshow, zoom or parallax runs; all text is
   visible.
4. Keyboard only: Tab to "Book a free consultation", Enter, fill in the form, send; the thank-you
   appears; Escape closes it and focus returns to the link. Send with an empty mobile: inline
   message, focus on the field. Try `010 1234 5678` and `1012345678`: both are accepted.
5. Newsletter: invalid email shows a message; a valid one shows the thank-you line.
6. Follow "Living", "Search", "Bag (0)": "coming soon" pages. Open `/en/nope`: not-found page, 404.
7. `pnpm --filter storefront test:e2e`: screenshots, axe (zero serious/critical) and behaviour
   specs pass. `pnpm --filter storefront lighthouse`: median LCP under 2.5 s.

Expected: Adel approves the page and its copy (SC-001). The approved screenshots become the
reference (step 7 in section 6).

## 3. Arabic homepage (Story 2, SC-002)

1. Choose "العربية" on `/en`: `/ar` opens, all text in Arabic, layout mirrored, the drawer opens
   from the left, the price reads `48,000 ج.م`, digits are Western, the wordmark is CASAMIA.
2. `curl -sI -H 'Accept-Language: ar' https://SITE_HOST/` → redirect to `/ar` and no `Set-Cookie`
   for the language. With `Accept-Language: en-US` → `/en`, even right after visiting `/ar`.
3. `pnpm --filter storefront test:unit`: message files have identical keys, and neither mentions
   Cairo.

## 4. Admin set up for Egypt (Story 3, SC-008)

1. Sign in at `https://admin.SITE_HOST` with `OWNER_EMAIL` / `OWNER_INITIAL_PASSWORD`.
2. Settings: store currency EGP only; region Egypt, prices include tax; tax region Egypt with VAT
   14%; store locales English and Arabic.
3. Locations & shipping: "Casamia workshop" → "Delivery in Egypt" with 27 service zones, no
   shipping options.
4. Categories: Living, Bedroom, Dining, Outdoor, Storage, Textiles, Decor; translations show the
   Arabic names.
5. Change the owner password, then `docker compose run --rm medusa-setup`: no duplicates, the new
   password still works.
6. `pnpm --filter backend test:integration` runs the same checks automatically.

## 5. Checks and images (Story 5, SC-009, SC-010, SC-013)

1. Open a pull request with a deliberate type error: `checks` fails and merging is blocked.
2. Open a pull request that changes one token colour: `e2e` fails on the screenshot comparison
   and shows the image difference.
3. Fix both, merge: `images.yml` publishes the three images for `linux/amd64` and `linux/arm64`
   with `sha-<short>` and `main` tags in under 30 minutes.
4. Re-run `e2e` 10 times on an unchanged pull request: no false failures.

## 6. Staging on Oracle Cloud (Story 6, SC-011, SC-012)

1. Follow `docs/runbook.md` → "First deploy": open ports 80/443 (security list and the instance
   firewall), install Docker, log in to GHCR, copy `docker-compose.yml` and `.env`
   (`SITE_HOST=<ip-with-dashes>.sslip.io`), then `docker compose pull && docker compose up -d
   --no-build`.
2. Without the password, `https://SITE_HOST` shows no page and no photo; with it, the homepage
   opens. `https://admin.SITE_HOST` shows the admin sign-in. Every response has
   `X-Robots-Tag: noindex, nofollow`.
3. Add the two UptimeRobot monitors and the Healthchecks.io check from the runbook.
   `docker compose stop storefront`: a "down" email arrives within 15 minutes; start it again:
   an "up" email arrives.
4. The next morning, `docker compose exec backup /usr/local/bin/list.sh` shows last night's backup;
   Healthchecks.io shows it green. Pause the backup service for a night: an email arrives that
   morning.
5. Move test: on a second empty server, follow "Move to a new server" in the runbook with the
   latest backup, and time it. The owner signs in there and sees the same data. Expected: under
   one hour.
6. After 7 nights: 7 backups in the bucket; after 31 days, the oldest is gone.
