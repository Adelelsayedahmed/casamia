# Quickstart: validate feature 001, phase by phase

Each block is the run-and-check for one phase's "done when" (`docs/phases.md`). Commands run from
the repository root. Settings: `contracts/environment.md`. Routes: `contracts/routes.md`.

## Prerequisites

- Node at the pinned version (`.node-version`, research R1), Corepack enabled (`corepack
  enable`), so pnpm 12.26.0 is used automatically.
- Docker with Compose v2 (phases 2, 6).
- Playwright browsers for e2e: `pnpm --filter storefront exec playwright install --with-deps`.
- `jq`, for phase 2's checks.

## Phase 1: monorepo and CI

```bash
pnpm install && pnpm lint && pnpm typecheck && pnpm test
# A clean clone has no .env files, so the build gets the settings CI gives it (ci.yml, "Build").
# Throwaway values: the build connects to nothing.
DATABASE_URL=postgres://build:build@localhost:5432/build JWT_SECRET=build-only \
  COOKIE_SECRET=build-only STORE_CORS=http://localhost:3000 ADMIN_CORS=http://localhost:9000 \
  AUTH_CORS=http://localhost:9000 SITE_URL=http://localhost:3000 \
  MEDUSA_BACKEND_URL=http://localhost:9000 MEDUSA_PUBLISHABLE_KEY=pk_build_only pnpm build
```

Expect: all five pass; coverage summary at ≥ 99% for each workspace. Open a PR: the CI run is
green. Proof of the gates (US1): each of a lint error, type error, failing test and failing build
on a throwaway branch turns CI red. With an older Node, `pnpm install` stops with a message
naming the required version.

## Phase 2: backend and Egypt seed

```bash
docker compose -f docker-compose.dev.yml up -d          # Postgres 16 + Redis 7
cp apps/backend/.env.example apps/backend/.env          # fill in JWT_SECRET and COOKIE_SECRET
                                                        # (openssl rand -hex 32), ADMIN_EMAIL, ADMIN_PASSWORD
pnpm --filter backend exec medusa db:migrate
pnpm --filter backend seed                              # prints the publishable key
pnpm --filter backend seed                              # second run: "nothing to add"
pnpm --filter backend dev
```

Expect: `http://localhost:9000/app` accepts the owner login; Settings show region Egypt (EGP), the
"Workshop" location, 27 service zones; Products → Categories shows the 5 groups and the 5 rooms
inside Furniture, with Arabic translations. A wrong password is refused.

```bash
curl -s -H "x-publishable-api-key: $KEY" "localhost:9000/store/product-categories?include_descendants_tree=true&parent_category_id=null" | jq '.product_categories[].handle'
curl -s -o /dev/null -w "%{http_code}\n" localhost:9000/store/product-categories   # refused without key
pnpm --filter backend test                              # unit + integration (Jest), coverage ≥ 99%
```

## Phase 3: storefront shell

```bash
cp apps/storefront/.env.example apps/storefront/.env.local  # MEDUSA_PUBLISHABLE_KEY: the seed's key
pnpm --filter storefront dev                            # http://localhost:3000
pnpm --filter storefront test
```

Expect: `/` goes to `/en` (or `/ar` with an Arabic browser or saved choice); `/ar` is mirrored;
the switch keeps the page; `/fr/x` shows the English 404; header turns solid on scroll; phone
menu traps focus and closes on Esc; newsletter thanks a valid email and sends no request.
Playwright at 375, 768, 1440, 2560 px in both languages, axe clean (the browser tests need phase
5's placeholder catalogue, so they run at the end of phase 5). Adel approves header, footer and
phone menu from the design samples.

## Phase 4: homepage part 1

Expect: hero (4 slides, 01/04, pauses in a hidden tab), sale banner (grows on scroll; gone after
its end date with a fake clock), Rooms / Storage / Textiles & Decor / Picked for you, plus the
Mattresses banner and "For the table" if Adel keeps them, prices "EGP 48,000" / "48,000 ج.م";
reduced motion stops every movement; LCP check passes. Adel approves each section.

## Phase 5: homepage part 2 and backend connection

```bash
pnpm --filter backend exec medusa db:migrate          # adds the category photo table and link
pnpm --filter backend seed                              # prints MEDUSA_PUBLISHABLE_KEY
pnpm --filter backend placeholder-catalogue             # photos, captions, Arabic text, sections
# apps/storefront/.env.local from phase 3 already has MEDUSA_BACKEND_URL=http://localhost:9000,
# the seed's MEDUSA_PUBLISHABLE_KEY and PHOTO_URL=http://localhost:9000/static
pnpm --filter backend dev & pnpm --filter storefront dev
# Every browser test, as CI runs them: the site built for :3200 (playwright.config.ts starts it
# there), then all projects; the catalogue tests sign in with the owner's login from
# apps/backend/.env and use the two backend settings above:
SITE_URL=http://localhost:3200 pnpm --filter storefront build
ADMIN_EMAIL=… ADMIN_PASSWORD=… MEDUSA_BACKEND_URL=… MEDUSA_PUBLISHABLE_KEY=… \
  pnpm --filter storefront test:e2e
```

The placeholder catalogue can run again without duplicates: it only fills in what is missing or
empty. So it also brings back categories, photos, captions and sections removed in the admin; run
it on a database the owner already uses only on purpose. Its photos are placeholders
(`design/PHOTO-SOURCES.md`).

Expect: booking drawer validation and thank-you (no network request); showroom; reviews hidden
with none. Create a room in the admin (Categories → Create, placed under Furniture; its Arabic
name and caption in Settings → Translations), give it a photo and a homepage section in the
"Photo and homepage" panel on its page → it appears on the homepage, in the nav and footer within
5 minutes (both languages). Stop the backend: the page
still renders from the saved copy; restart the storefront with the backend still stopped: the
category cards and links are left out and every other section shows; one log line per outage.

## Phase 6: production Docker

```bash
pnpm test:deploy        # builds the images, starts the store, checks it, removes it
```

Or by hand, as in `deploy/README.md` ("Try it on a laptop"): the test settings
(`deploy/tests/compose.test.yml`, `deploy/tests/stack.env`) start the store with a local S3
server in place of R2 and HTTPS on `https://shop.localhost:8443` and `https://api.localhost:8443`;
`run --rm backup backup.sh` makes a backup.

Expect: every service healthy; storefront and admin through Caddy over HTTPS; the worker does not
serve `/app`; a backup file lands in the bucket; `restore.sh` into an empty database gives the
same row counts. Removing a required setting stops `docker compose`, or the image's container,
with a message naming it.

## Phase 7: staging

Set the repository variable `PHOTO_URL` (`deploy/README.md`, steps 1 and 2), then merge to
`main` → `images.yml` pushes `casamia-storefront` and `casamia-backend` for amd64 and arm64 and
checks both are listed (`docker buildx imagetools inspect ghcr.io/<owner>/casamia-storefront:main`
lists both). Follow `deploy/README.md` on the Oracle instance, then:

```bash
STAGING_URL=https://<ip>.sslip.io pnpm test:post-deploy
```

Expect: valid HTTPS, `/en` and `/ar` 200, admin sign-in 200, security headers,
`X-Robots-Tag: noindex, nofollow`, the robots meta tag and `robots.txt` `Disallow: /`; no password
prompt; both images list amd64 and arm64.
