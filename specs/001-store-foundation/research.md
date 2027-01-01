# Research: Store foundation (feature 001)

Phase 0 of `/speckit-plan`, 2026-12-05. Versions were read from the npm registry and
nodejs.org on this date. Each item: **Decision**, **Rationale**, **Alternatives considered**.
Adel approved every recommendation on 5 Dec 2026 (Node version, test runners, coverage
exclusions, data model D1–D6).

## R1. Runtime: Node.js version (decided: Node 24)

- **Decision (Adel, 5 Dec 2026)**: **Node 24 LTS, pinned to 24.23.0** in `.node-version`,
  `engines` (`>=24`) and the Docker base images. The install check rejects Node below 24.
- **Rationale**: Node 22 reaches end of life on 30 April 2027, about 5 months away and probably
  before launch. Node 24 is supported until April 2028. Medusa 2.23.2 (`>=22.22.0`), Next.js 16.5
  (`>=20.9.0`) and every other tool below accept it.
- **Alternatives**: Node 26 (newest LTS, "Lithium", 26.14.0): longest support, but brand-new and
  less tried with Medusa. Node 22 (22.23.5): needs a runtime upgrade within months.
- Recorded in `docs/decisions.md` and `docs/phases.md`.

## R2. Package and tool versions (pinned exactly)

| Tool | Version | Note |
|---|---|---|
| pnpm | 12.26.0 | `packageManager` field + Corepack |
| Next.js | 16.5.1 | `@next/eslint-plugin-next` 16.5.1; `proxy.ts` replaces `middleware.ts` since 16. Was 16.5.0 until 15 Dec 2026 (T204) |
| React / React DOM | 19.3.1 | Medusa 2.23.2 also peers on react-dom ^19.3.1 |
| next-intl | 4.16.3 | peers on Next ^16 |
| Medusa | 2.23.2 (`@medusajs/medusa`, `framework`, `cli`, `js-sdk`, `test-utils`) | Express 5, admin on React 19 / Vite 8 |
| Tailwind CSS | 4.3.5 | |
| TypeScript | **6.0.3** | see R3 |
| ESLint | 10.16.0, typescript-eslint 8.74.0 | flat config |
| Prettier | 3.10.3 | Was 3.10.2 until 15 Dec 2026 (T204) |
| Vitest + @vitest/coverage-v8 | 5.1.2 | storefront and packages |
| Jest | 30.5.2 (+ `@swc/jest`) | backend only, see R5 |
| Playwright | 1.65.2, `@axe-core/playwright` 4.14.1 | |
| Testing Library React | 16.3.3, happy-dom 21.0.4 | component tests |
| zod | 4.6.7 | validates content and backend responses at the boundary |
| eslint-plugin-rtl-friendly | 0.5.1 | see R8 |

Versions are re-checked when phase 1 starts; any newer patch is taken only if CI passes.

Re-checked on 15 Dec 2026 (T204): only the two patches above were taken. Newer minor and major
versions wait for their own PR: pnpm 12.29.0, next-intl 4.17.3, Medusa 2.24.1 (also fixes the
DOMPurify finding of T205), TypeScript 7.0.2 (R3), ESLint 10.17.0, typescript-eslint 8.76.0,
Playwright 1.66.0. The rest of the table is still the latest.

## R3. TypeScript 6.0.3, not 7

- **Decision**: TypeScript 6.0.3 everywhere, `strict: true`.
- **Rationale**: npm's `latest` is 7.0.2 (the new native compiler), but typescript-eslint 8.74.0
  peers on `typescript >=4.8.4 <6.1.0`, and Medusa's CLI itself depends on
  `@typescript/typescript6`. TypeScript 7 would break type-aware linting.
- **Alternatives**: TS 7 for type checking only plus TS 6 for lint: two compilers, more moving
  parts. Revisit when typescript-eslint supports 7.

## R4. Monorepo layout and scripts

- **Decision**: pnpm workspaces: `apps/storefront`, `apps/backend`, `packages/tsconfig`,
  `packages/design-tokens`, `packages/eslint-config`. Root scripts `lint`, `typecheck`, `test`,
  `build` run each workspace with `pnpm -r`. No Turborepo/Nx.
- **Rationale**: two apps and three small packages; `pnpm -r` with workspace topological order is
  enough (constitution VI, YAGNI).
- **Alternatives**: Turborepo (remote caching not needed at this size).

## R5. Test runners and coverage (decided: Jest in the backend)

- **Finding**: Medusa's integration test runners (`medusaIntegrationTestRunner`,
  `moduleIntegrationTestRunner` from `@medusajs/test-utils`) are documented for **Jest only**
  (`@swc/jest`, `TEST_TYPE=integration:http|integration:modules|unit`). No source shows them
  working under Vitest.
- **Decision (Adel, 5 Dec 2026)**: the backend uses **Jest for all its tests** (unit and
  integration), with one coverage report and one 99% threshold. Storefront and packages use
  **Vitest**. Constitution V was amended to say so (version 1.5.0).
- **Alternatives**: (B) backend unit tests in Vitest, integration in Jest, coverage merged with
  `istanbul-lib-coverage` and checked by a script: honours the wording, more tooling. (C) run the
  Medusa runners under Vitest's Jest-compatible globals: unsupported, likely to break on upgrades.
- **Coverage**: v8 provider in Vitest, `coverageProvider: "v8"` in Jest; thresholds 99% for lines,
  branches, functions and statements per workspace; 100% for money code (the price formatter in
  this feature) through per-file thresholds. CI fails below them.
- **Coverage exclusions (approved by Adel, 5 Dec 2026; listed in constitution V)**: framework
  config files that
  hold no logic (`next.config.ts`, `medusa-config.ts`, `vitest.config.ts`, `jest.config.js`,
  `playwright.config.ts`, `eslint.config.js`, `postcss.config.mjs`), generated output (`.next/`,
  `.medusa/`), type-only `*.d.ts`, test files themselves, and shell scripts
  (`deploy/backup/*.sh`, `apps/*/docker-entrypoint.sh`), which are tested by `deploy/tests`
  (constitution 1.5.1). Nothing else.

## R6. Locale routing (next-intl 4 on Next.js 16)

- **Decision**: `next-intl` with `localePrefix: "always"`, locales `en` and `ar`, default `en`,
  `localeDetection: true` and the locale cookie (`NEXT_LOCALE`). The `proxy.ts` default export is
  `createMiddleware(routing)`, wrapped by a small function that first checks unsupported locale
  prefixes (below).
- **Rationale**: next-intl's negotiation order is cookie → `Accept-Language` → default, which is
  exactly FR-013. `[locale]` segment + `setRequestLocale` keeps pages server-rendered.
- **Unsupported prefix**: plain next-intl would redirect `/fr/x` to `/en/fr/x` (or `/ar/fr/x`
  for Arabic browsers). Spec says `/fr/...` shows the branded 404 **in English**. The wrapper
  treats a first segment matching a language-code pattern (`^[a-z]{2}(-[a-z]{2})?$`, case
  ignored) that is not `en`/`ar` as unsupported and rewrites to the English not-found page with
  status 404.
- **The 404 is drawn on the server** (code review, 15 Dec 2026): a `notFound()` thrown by a page
  under the `[locale]` root layout reaches Next's error shell, so the server HTML had no `lang`,
  `dir` or content until JavaScript ran. Addresses no page matches now get
  `app/global-not-found.tsx` (Next's `experimental.globalNotFound`, meant for a root layout under
  a dynamic segment): the whole frame in the address's language (next-intl's `X-NEXT-INTL-LOCALE`
  request header; English when absent), status 404, drawn on the server. The `[...rest]` catch-all
  is gone, and a `next.config.ts` afterFiles rewrite sends a one-segment address the proxy leaves
  alone (`/unknown.txt`, `/api`) to `/en/...`, so it is unmatched too. Still true: a `notFound()`
  thrown by a page (`[locale]/not-found.tsx`) is drawn in the browser only. Product pages
  (feature 002) that call `notFound()` need this looked at again.
- **Alternatives**: next-i18next v16 (more config), hand-written proxy (re-implements
  negotiation).

## R7. Fonts

- **Decision**: `next/font/google` for Cormorant Garamond (300, 300 italic, 400, 500), Hanken
  Grotesk (300, 400, 500) and IBM Plex Sans Arabic (300, 400), `display: "swap"`, exposed as CSS
  variables used by the design tokens. Fonts are downloaded at build time and served from the
  site itself.
- **Alternatives**: `@fontsource/*` packages (no network at build, but manual subsetting).
- **Changed (24 Dec 2026, Adel)**: the files are kept in `apps/storefront/src/app/fonts/` and
  loaded with `next/font/local`. Google Fonts sometimes served CI another version of the two
  Cormorant Garamond files, and the approved homepage pictures failed. Only the subsets the pages
  use are kept (see that folder's README).

## R8. Ban on left/right styling (FR-015)

- **Decision**: `eslint-plugin-rtl-friendly` 0.5.1, rule `no-physical-properties` as an
  **error**, in the shared ESLint config. It flags Tailwind classes such as `ml-*`, `pr-*`,
  `left-*`, `text-left`, `border-l-*`, `rounded-r-*` and suggests logical ones (`ms-*`, `pe-*`,
  `start-*`, `text-start`). Peer ranges: ESLint ≥9, Tailwind ≥3.3 or ≥4.
- **Proof**: a fixture test lints a file with physical classes and expects errors, and a clean
  file and expects none (phase 3 test). If the fixture shows a gap (the plugin is 0.x beta), a
  small local rule in `packages/eslint-config` fills it, with its own RuleTester tests.
- **Plain CSS**: the few hand-written CSS rules (`globals.css`) use only logical properties; a
  unit test greps the CSS files for `left`, `right`, `margin-left`, etc.
- **Alternatives**: `eslint-plugin-tailwind-rtl` (warning by default, smaller user base);
  better-tailwindcss `enforce-logical-properties` (pulls in a whole rule set).

## R9. Medusa backend setup (phase 2)

- **Decision**: Medusa 2.23.2 project in `apps/backend`, trimmed of the starter's demo code.
  `medusa-config.ts` reads everything from env. When `REDIS_URL` is set, it registers the Redis
  modules shipped with 2.23.2: event bus (`@medusajs/event-bus-redis`), workflow engine
  (`@medusajs/workflow-engine-redis`), locking (Redis provider `@medusajs/locking-redis`) and
  cache. Without `REDIS_URL` Medusa falls back to its in-memory modules (FR-010).
- **Cache module detail**: 2.23.2 ships both the older `@medusajs/cache-redis` and the newer
  Caching Module (`@medusajs/medusa/caching` with provider `@medusajs/caching-redis`), which the
  docs still put behind `featureFlags: { caching: true }`. Use the one that needs no feature
  flag (`cache-redis`) unless the 2.23 docs mark it deprecated when phase 2 starts.
  Kept on 12 Dec 2026 (review C10): the installed package's README marks `cache-redis`
  deprecated since 2.11, but in 2.23.2 the Caching Module still needs the `MEDUSA_FF_CACHING`
  feature flag. Revisit at the next Medusa upgrade.
- **Worker mode**: `projectConfig.workerMode` from `WORKER_MODE` (`server` | `worker` |
  `shared`), `admin.disable` from `ADMIN_DISABLED` (`true` on the worker). Same image, two
  containers (FR-046).
- **Seed**: a Medusa exec script (`medusa exec ./src/scripts/seed.ts`) built from workflows in
  `@medusajs/core-flows` (store, sales channel, publishable key, region, stock location,
  fulfillment set with service zones, categories, translations). Each step looks up by a stable
  key (handle, name, code) and creates only what is missing (FR-008). The owner user is created
  with `medusa user` logic inside the script, from `ADMIN_EMAIL` / `ADMIN_PASSWORD`; missing
  values stop the script before any write.
- **Starting data in one list**: the categories and governorates are typed data files
  (`src/scripts/seed-data/`), so a change after the design samples touches only that list and
  its tests (spec Assumptions).

## R10. Arabic names, photos and homepage placement in Medusa (data model, decided)

- **Finding**: the Translation Module is **stable and on by default since Medusa 2.22.7** (no
  feature flag). It translates `ProductCategory.name` and `.description`,
  `ProductCollection.title`, and product fields. Translations are created with
  `POST /admin/translations/batch` (workflow `batchTranslationsWorkflow`) or the Translation
  Module service in a workflow step; the admin has a bulk translation editor. The storefront asks
  for a locale with the `locale` query parameter or the `x-medusa-locale` header; missing
  translations fall back to the original (English) value. Metadata is not translatable.
- **Finding**: core Medusa has **no photo field on categories or collections**. Medusa's own
  tutorial adds a small module with an image model linked to `ProductCategory` plus an admin
  widget for upload.
- **Finding**: categories already have `rank`, `is_active`, `is_internal`, `parent_category_id`
  and `description`. Collections have only `title`, `handle` and `metadata` (no order or
  visibility).
- **Decision (Adel, 5 Dec 2026)**: the recommended options in `data-model.md`: Translation
  Module for Arabic (D1), a small `category_media` module with an upload widget for photos (D2),
  `metadata.home_section` + translated `description` as caption + metadata order/visibility for
  collections (D3), governorate Arabic names in service zone metadata (D4), groups with rooms as
  children of Furniture (D5), Storage cards as child categories (D6).

## R11. Categories and collections in the storefront: cache and fallback (phase 5)

Phase 5 reads categories only; collections join this reader in feature 002 (Adel, 11 Dec 2026).

- **Decision**: one server-only module, `src/lib/catalog/navigation.ts`, is the only reader of
  categories and collections. It calls the Store API through `@medusajs/js-sdk` with the
  publishable key and the locale header, validates the response with zod, and keeps:
  - a fresh copy for 5 minutes (TTL 300 s, FR-041);
  - the **last good copy** in memory after the TTL;
  - a request timeout (2.5 s) so a slow backend counts as down.
  On failure it returns the last good copy; with none it returns "unavailable" and the sections
  leave their cards and links out (FR-042). The failure is logged once until the next success.
  While the backend is failing, a visit does not wait for it: it gets the last good copy (or none)
  at once, and one request at a time checks whether the backend is back, so a hung backend does
  not add 2.5 s to every visit (Adel, 12 Dec 2026). It reads every page of the list, and a single
  category that does not match is left out and logged instead of failing the whole read (review
  C5, 12 Dec 2026). A visit after the 5 minutes still waits for the new read while the backend
  is up: serving the old copy while reading in the background would let an owner who renames a
  category on a quiet day see the old name long after the 5 minutes of SC-005. Changed by the code
  review of 16 Dec 2026 (Adel's pick, once the layout also read the whole catalogue for the
  menus): after a language's first good copy, a timer reads it again every 4/5 of the TTL, so the
  copy is never older than the 5 minutes and no visit waits; the 2.5 s limit is per request.
- **Rendering**: pages that show this data render per request (`await connection()`), so a build
  never needs the backend and a restart starts with no saved copy, as the spec expects.
- **Rationale**: Next.js `"use cache"` serves stale data only within its own cache lifetime and
  throws when a refetch fails after expiry; the spec needs "last copy, else leave out" no matter
  how old. An explicit module is fully unit-testable with fake timers and fake fetch.
- **Alternatives**: ISR `revalidate: 300` (needs the backend at build time; behaviour on failure
  is framework-internal and hard to test); Next `cacheComponents` (same problem after expiry).

## R12. Content source for homepage content (phases 4–5)

- **Decision**: `src/content/` holds the typed content (`home.ts`, EN and AR values, image paths)
  behind one interface `ContentSource` (`contracts/content-source.md`). Sections only call
  `getHomeContent(locale)`; feature 005 swaps the implementation for the admin content page.
  The data is validated by a zod schema in a unit test (and at runtime once it comes from the
  admin).
- **Rationale**: FR-039; sections never import the data file directly.

## R13. Dates in Egypt time (sale end date, booking days)

- **Decision**: all "which day is it" logic uses the `Africa/Cairo` time zone through
  `Intl.DateTimeFormat` (no date library). The sale shows through the whole end date and is gone
  from the next day 00:00 Egypt time (FR-029). Booking days: the next 14 days from tomorrow,
  Fridays included (Adel, 13 Dec 2026, FR-033); times read "3 pm" / "3 مساءً". Both are pure functions with the clock passed in, tested with fixed
  dates around midnight and DST changes.
- **Note**: `Africa/Cairo` is only the IANA zone identifier in code, never brand copy.

## R14. Egyptian mobile validation

- **Decision**: a pure function normalises input (strip spaces, dashes; accept `+20`, `0020`,
  `20`, leading `0`) and accepts 10 digits starting `10`, `11`, `12` or `15` (spec Assumptions).
  Returns the E.164 form `+201XXXXXXXXX`.
- **Other countries (Adel, 12 Dec 2026)**: the booking drawer has a country code list. A number
  from another country is its code and number, checked by length only (8 to 15 digits in all,
  E.164). The field keeps digits only as they are typed or pasted (`mobileDigits`), so the code
  comes from the list; a pasted number that starts with `+` and the code picked loses that code,
  and a number that starts with `00` carries its own code, whatever is picked.
- **Country codes**: the short list is typed in `phone.ts`. Every other country's code comes
  from `libphonenumber-js` 1.13.18 (`getCountries`, `getCountryCallingCode`), imported on demand,
  when a visitor picks "Other countries", so most visitors never download it. The list then
  opens again with `showPicker()` where the browser has it; elsewhere the visitor opens it.
  Country names come from `Intl.DisplayNames`, so none are typed or translated by hand.
- **Length per country (Adel, 12 Dec 2026)**: when a number from outside Egypt is sent, the
  same library is imported and `validatePhoneNumberLength` must find a length that country uses
  (`mobileLengthFits`). The lengths in its small metadata cover every kind of number in the
  country, not only mobiles. An Egyptian number never waits for it. If the import fails, the
  overall length (8 to 15 digits) alone decides.
- **Longest number (Adel, 12 Dec 2026)**: the field stops at the number's longest length
  (`mobileInput`, `mobileMost`). Egypt's is known (10 digits, after an optional `0`, `20` or
  `0020`). Another country's is found with the same library when the country is picked
  (`longestNumber`: the longest run of digits that is not `TOO_LONG`); until it is known, and
  if the import fails, the E.164 limit of 15 digits with the code applies.
- **Alternatives**: checking each foreign number's digits against its country's mobile patterns
  (the library's larger metadata, about twice the download). Loading the codes when the
  drawer opens: simpler, but every visitor pays for it. Revisit if checkout
  (feature 003) takes foreign mobiles. A hand-typed table of 245 codes: easy to get wrong.

## R15. Production Docker (phase 6)

- **Storefront image**: multi-stage, `node:<pinned>-bookworm-slim`, `output: "standalone"`, runs
  `node server.js` as user `node`.
- **Backend image**: multi-stage, `medusa build` output (`.medusa/server`), production install,
  runs as `node`; `WORKER_MODE` and `ADMIN_DISABLED` choose the role; an entrypoint runs
  `medusa db:migrate --execute-safe-links` only in `server` mode, then `medusa start` (without
  the flag, an upgrade that removes or changes a link between modules makes the migration ask
  which link tables to change, and the container hangs; code review of 15 Dec 2026).
- **Caddy**: `caddy:2`, Caddyfile with two site blocks from env (`SITE_HOST`, `BACKEND_HOST`),
  temporary `<ip>.sslip.io` hostnames until the domain exists. The backend's block serves the
  admin at `/app` and the API, and sends its bare address to `/app` (Adel, 13 Dec 2026, option
  B: one backend address, the usual Medusa setup, so the admin's calls stay same-site).
- **Backup**: a small image (postgres 16 client + rclone + supercronic) runs nightly:
  `pg_dump | gzip` → upload to R2 (S3 API) with a dated name → `rclone delete --min-age 30d`.
  A `restore.sh` downloads a chosen backup, checks it is whole (`gzip -t`), and restores it into
  an empty database in one transaction (psql saves whatever reaches it before its input ends, so
  a download that broke off must never be streamed in; code review of 15 Dec 2026). Tested in CI
  with back-dated objects (phase 6 tests). The scripts are shell; their tests are Vitest
  integration tests that run them against real Postgres and an S3 test server. Built on the
  server by `docker compose` (only the storefront and backend images go to GHCR); the schedule
  comes from `BACKUP_SCHEDULE`, so there is no crontab file.
- **S3 test server** (phase 6, Dec 2026): MinIO no longer publishes its Docker images (Docker
  Hub and Quay hold none), so the tests use rclone's own `rclone serve s3`, from the backup image.
  It keeps rclone's modification times, which `--min-age` reads, as R2 does.
- **Database without SSL**: Postgres runs beside the backend on the stack's private network.
  Medusa 2.23.2 tries SSL with any database host other than localhost unless the URL says
  `ssl_mode=disable`, and reads that only for its own connection, not for the migration lock
  and the modules' connections; `src/config/modules.ts` passes it on as Medusa's driver option.
- **Fail fast on missing settings**: `docker compose` refuses to start without a required
  setting of `deploy/.env` (`${NAME:?}`), and each entrypoint checks its own required variables
  and exits with a message naming the missing ones (FR-047).
- **Arm64 and amd64**: CI's deploy job builds and runs both images on an amd64 and an arm64
  machine (GitHub's free arm64 runners for public repositories), rather than building arm64
  under emulation.
- **Alternatives**: R2 lifecycle rules for the 30-day deletion (not portable to other providers
  or the test server).

## R16. Staging and "do not index" (phase 7)

- **Decision**: env `SITE_INDEXABLE=false` on staging. The storefront then serves `robots.txt`
  with `Disallow: /`, a `noindex, nofollow` robots meta tag, and an `X-Robots-Tag: noindex,
  nofollow` header. No password (FR-054). The post-deploy check asserts all three.
- **Read for each visit** (phase 7): the header is set by the proxy (`src/proxy.ts`), not in
  `next.config.ts`, whose headers are fixed when the site is built; `robots.ts` waits for the
  visit (`connection()`). So one image serves staging and the live shop, and only `SITE_INDEXABLE`
  in `deploy/.env` differs (checked on a build made without the setting and started with `true`
  and `false`). An invalid value keeps the site out of search engines.
- **Post-deploy check** (`deploy/tests/post-deploy.test.ts`): against `STAGING_URL` with the usual
  certificate authorities, and, in `pnpm test:deploy`, against the test stack with Caddy's local
  authority, so the checks are known to pass on a correct deploy before a server exists. The image
  check (`manifest.test.ts`) runs in `images.yml` after each push, on the tag it published.
- **Browser tests against the built backend** (FR-051): CI's e2e job starts the backend from
  `medusa build`'s output, as its image does, instead of `medusa develop`. The production image
  itself needs Redis and S3 storage, which the full stack of the deploy job provides; the browser
  suite's placeholder catalogue and its photos are a development tool kept out of the image (T210).
- **Images workflow**: `images.yml` on push to `main`: `docker/setup-qemu-action`,
  `docker/setup-buildx-action`, `docker/build-push-action` with `platforms:
  linux/amd64,linux/arm64`, tags `sha-<short>` and `main`, GHCR login with `GITHUB_TOKEN`. Each image on a
  machine of its own since feature 006: one machine ran out of disk building both.
  Checked by actionlint in CI.
- **Alternative**: native arm64 runners with a manifest merge (faster builds); kept for later if
  QEMU builds are too slow.

## R17. Page speed and images

- Hero: first slide `next/image` with `priority` and `fetchPriority="high"`, the rest lazy;
  AVIF/WebP via Next image optimisation; `sizes` set per layout. LCP budget 2.5 s on throttled
  mobile is checked by a Playwright test that reads the LCP entry (phase 4), plus a Lighthouse CI
  run on the homepage.

## R18. Product sourcing

Not researched or asked: Adel decides what Casamia sells (5 Dec 2026).

## Sources

- npm registry (`npm view`), nodejs.org/dist/index.json, read 2026-12-05.
- [Medusa Translation Module](https://docs.medusajs.com/resources/commerce-modules/translation),
  [Translations generally available](https://medusajs.com/blog/translations-generally-available)
- [Medusa worker mode](https://docs.medusajs.com/learn/production/worker-mode)
- [Medusa caching module](https://docs.medusajs.com/resources/infrastructure-modules/caching)
- [Medusa testing tools](https://docs.medusajs.com/learn/debugging-and-testing/testing-tools)
- [Medusa category images tutorial](https://medusajs.com/blog/category-images-tutorial/)
- [Next.js 16.5](https://nextjs.org/blog/next-16-5)
- [next-intl proxy / middleware](https://next-intl.dev/docs/routing/middleware)
- [eslint-plugin-rtl-friendly](https://github.com/AhmedBaset/eslint-plugin-rtl-friendly)
