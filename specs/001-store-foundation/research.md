# Research: Store Foundation

Phase 0 output for `specs/001-store-foundation/plan.md`. Each entry: decision, rationale,
alternatives. Facts that changed after 2025 were checked on 2026-12-05 (sources at the end).

## R1. Monorepo and package manager

- **Decision**: pnpm workspaces (`apps/*`, `packages/*`), no Turborepo or Nx. Root `.npmrc` with
  Medusa's required hoist patterns and `save-exact=true`. `packageManager` pins the exact pnpm
  version.
- **Rationale**: Medusa documents pnpm monorepos (v2.13+) with four `public-hoist-pattern`
  entries (`*@medusajs/*`, `@tanstack/react-query`, `react-i18next`, `react-router-dom`). Two apps
  and two small packages don't need a task runner; `pnpm -r` is enough (Constitution VI, YAGNI).
- **Alternatives**: Turborepo (caching not needed at this size); yarn/npm workspaces (pnpm is
  named in the constitution). Medusa's troubleshooting page still says "pnpm only in single-package
  projects", but the newer configuration guide has a dedicated monorepo section; we follow the
  guide and keep shared packages free of `@medusajs/framework` imports (or declare it as a peer
  dependency, as the guide requires).

## R2. Runtime

- **Decision**: Node.js 24 LTS everywhere (CI, images, local). Images from `node:24-bookworm-slim`.
- **Rationale**: Meets "Node ≥ 22.22" from `docs/decisions.md`; Node 24 is LTS until April 2028,
  while Node 22 leaves support in April 2027, close to launch. Medusa supports up to Node 24;
  Node 25+ has known issues. Debian slim (glibc) avoids musl problems with `sharp` and Medusa
  native deps; official images are multi-arch.
- **Alternatives**: Node 22 (shorter support window); Alpine (musl friction).

## R3. Storefront framework and language routing

- **Decision**: Next.js 16.5 App Router with `output: 'standalone'`; `next-intl` (v4, latest
  compatible) for routing and messages. Locales `en`, `ar`; `localePrefix: 'always'`;
  `localeDetection: true` (uses `Accept-Language`); `localeCookie: false` so no choice is
  remembered (clarification Q2). Locale routing runs in `src/proxy.ts` (Next 16 renamed
  `middleware.ts` to `proxy.ts`; next-intl's setup is otherwise unchanged). Pages are
  **rendered on request** (Adel, 2026-12-05): a `getSiteSettings()` helper awaits
  `connection()` and reads the settings from the environment, so the server's `.env` reaches the
  page although images are built in CI. Settings the storefront reads have no `NEXT_PUBLIC_`
  prefix, because Next.js fixes those values at build time.
- **Rationale**: next-intl is the standard App Router i18n library: locale segment, message
  files, `dir` handling, typed messages. Rendering on request keeps "one `.env` configures
  everything" (Constitution VI) with servers that never build (FR-030); it costs a few
  milliseconds per visit and doesn't affect LCP, which the hero photo dominates. The homepage
  still never calls the backend, so it stays up when the backend is down (FR-027).
- **Alternative rejected**: static pre-rendering at image build time (the WhatsApp number,
  Instagram link and `ROBOTS_NOINDEX` would be fixed in the image, so changing them would need a
  new build).
- **Verify during implementation**: an e2e test asserts that `/` with `Accept-Language: ar`
  redirects to `/ar`, that no `NEXT_LOCALE` cookie is set, and that a second visit with an
  English browser after visiting `/ar` lands on `/en`.
- **Alternatives**: Next's built-in Pages-Router i18n (not for App Router); hand-rolled proxy
  (more code to maintain); `next-i18next` (less App Router focus).

## R4. Styling, tokens and RTL

- **Decision**: Tailwind CSS 4 with tokens defined once in `packages/design-tokens/tokens.css`
  (`@theme`: paper, paper2, ink, mute, line, the three font families, the ease curve, breakpoints
  `mobile` ≤ 1000 px and `large` ≥ 1800 px). Components use Tailwind utilities; the few
  mockup-specific effects (keyframes, the sale banner clip-path, hero progress bars) live in one
  co-located `home.css` that only uses token variables. Only logical properties and utilities
  (`ms-*`, `pe-*`, `start-*`, `text-start`, `inset-inline-*`); a unit test fails the build if a
  physical class or property (`ml-`, `pr-`, `left-`, `text-right`, `margin-left` …) appears.
- **Rationale**: Constitution III (logical properties) and IV (tokens); one stylesheet serves
  both directions. Porting the mockup's hand-tuned rules for the few complex effects is safer for
  "exact" than re-deriving them as utilities.
- **Alternatives**: CSS Modules only (drifts from the stack in the tech spec); stylelint plugin
  for logical properties (a 20-line test is enough).

## R5. Fonts

- **Decision**: `next/font/google`, self-hosted at build time: Cormorant Garamond (300, 400,
  500, italic 300), Hanken Grotesk (300, 400, 500), IBM Plex Sans Arabic (300, 400; also used
  for Arabic headings). `display: swap`, Latin/Arabic subsets only.
- **Rationale**: No third-party font request at runtime (speed, privacy); the same families as
  the mockup.
- **Alternatives**: Google Fonts CSS link as in the mockup (extra round trip, worse LCP).

## R6. Images

- **Decision**: Mockup photos copied to `apps/storefront/public/img/` with a `PLACEHOLDER.md`
  note. `next/image` with AVIF then WebP, `sizes` matching each grid. The first hero photo is
  preloaded with high fetch priority; the other three hero slides and the sale photos load after
  the first paint. The image optimizer runs in the storefront container (`sharp` ships with
  Next).
- **Rationale**: FR-005 and SC-003. Cloudflare's CDN can sit in front later without code changes.
- **Alternatives**: Pre-generated responsive images at build (more tooling, same result).

## R7. Motion

- **Decision**: Port the mockup's scripts into small client hooks: `useSlideshow` (hero 8 s,
  sale 6.5 s, progress bars, counter), `useHeaderSolid`, `useReveal`
  (IntersectionObserver), `useParallax` and `useSaleFrame` (requestAnimationFrame,
  passive scroll). All read `prefers-reduced-motion` and do nothing when it is set. Reveal styles
  apply only after a `js` class is set on `<html>`, so content is visible without scripts.
- **Rationale**: Matches the mockup behaviour 1:1 without an animation library (YAGNI); keeps the
  client JavaScript small.
- **Alternatives**: Framer Motion or GSAP (heavier, harder to match the mockup's exact curves).

## R8. Booking drawer and newsletter

- **Decision**: Native `<dialog>` opened with `showModal()` (focus is trapped and Escape works
  natively), slid in from the inline-end side with CSS transitions (`@starting-style`). Focus
  returns to the opener on close; a click on the backdrop closes it. Days: the next 12 days from
  tomorrow, Fridays included (Adel, 2026-12-05), computed in the `Africa/Cairo` time zone (a technical setting, not
  brand copy). Labels via `Intl.DateTimeFormat` with `ar-EG-u-nu-latn` / `en-GB` so digits stay
  Western. Mobile check: strip spaces, accept an optional leading `0`, then `1[0125]` + 8 digits.
  Newsletter: email check, then a thank-you line in place of the field. Nothing is sent or stored
  (clarification from /speckit-specify).
- **Rationale**: Native dialog gives the accessibility requirements of FR-011 with the least
  code.
- **Alternatives**: Custom focus trap (more code, more bugs); a UI library (heavier).

## R9. Price and number formatting

- **Decision**: One `formatPrice(amount, locale)` helper: Western-digit grouping, then the
  locale's literal from messages: `EGP 48,000` / `48,000 ج.م`. No decimals.
- **Rationale**: `Intl` currency output for `ar-EG` adds a trailing dot and direction marks
  (`ج.م.‏`), which differs from the constitution's exact format. A tiny tested helper is exact.
- **Alternatives**: `Intl.NumberFormat` currency style (format mismatch).

## R10. Unbuilt pages, not-found, SEO and staging privacy

- **Decision**: A list of planned paths (rooms, the seven categories, storage types, made to
  measure, showroom, sale, search, account, bag, help pages, privacy, terms, placeholder product
  slugs). `app/[locale]/[...slug]` renders the "coming soon" page for planned paths and
  `notFound()` for anything else. Unknown language prefixes fall through next-intl to
  `/<browser language>/<path>` (`/ar/…` for an Arabic browser, else `/en/…`), so the visitor
  gets the not-found page in their browser's language with links to both homepages.
  Every page sets `<html lang dir>` and `alternates.languages` (hreflang). When `ROBOTS_NOINDEX`
  is on, pages get `noindex` metadata and `robots.txt` disallows everything; Caddy also adds
  `X-Robots-Tag: noindex, nofollow` on every staging host.
- **Rationale**: FR-007, FR-019 and FR-034; no dead links during staging.

## R11. Commerce backend configuration

- **Decision**: Medusa 2.23.2 with `MEDUSA_WORKER_MODE` (`server` / `worker`) from the same image;
  the admin dashboard is served by the server only (`DISABLE_MEDUSA_ADMIN` on the worker). Redis
  modules for the event bus, workflow engine, locking and caching. File module: the S3 provider
  pointed at a Cloudflare R2 media bucket (nothing is uploaded in this feature, but uploads must
  never land on the server, per Constitution VI). The Translation Module is on by default since
  v2.22.7 and supports `ProductCategory.name/description`, `Region.name` and `TaxRate.name`.
- **Rationale**: Constitution I and VI; worker separation is Medusa's production pattern.
- **Alternatives**: Local file provider (breaks portability); a single Medusa process (no
  separation of background jobs).

## R12. The Egypt setup (seed)

- **Decision**: A one-shot compose service `medusa-setup` (same backend image) runs
  `medusa db:migrate` and then `medusa exec` on the setup script (`./src/scripts/setup-egypt.ts` in development; the compiled `.js` under `.medusa/server` in the image). The server and worker
  start only after it completes successfully. The script is idempotent: every record is looked up
  by a natural key (see `data-model.md`) and created only if missing; existing records are never
  overwritten. Governorate and category data (English, Arabic, ISO 3166-2 codes) live in
  `packages/egypt` so the seed and, later, the address form share one list. Service zones are not
  covered by the Translation Module, so each governorate's Arabic name and ISO code go in the
  service zone's `metadata`. Categories get Arabic names through the Translation Module. The owner
  is created with Medusa's user and auth workflows only when no user with `OWNER_EMAIL` exists.
- **Rationale**: FR-022/FR-023 and Story 3; a re-run can never duplicate data or reset a
  password.
- **Alternatives**: `medusa user` CLI (not idempotent); storing Arabic names in `metadata` for
  categories too (bypasses the admin's translation editor).

## R13. Prices including VAT

- **Decision**: Region "Egypt" (country `eg`, currency `egp`) with `is_tax_inclusive: true`;
  store default currency EGP. Tax region `eg` with the system tax provider and a default rate
  named "VAT", code `VAT`, rate 14 (Arabic name "ضريبة القيمة المضافة" via the Translation
  Module).
- **Rationale**: Clarification Q1: prices are final and the rate is recorded so orders and
  reports can show the VAT part.

## R14. Containers, hostnames and HTTPS on a temporary address

- **Decision**: One `docker-compose.yml`: `caddy`, `storefront`, `medusa-setup` (one-shot),
  `medusa-server`, `medusa-worker`, `postgres`, `redis`, `backup`. Every service has
  `restart: unless-stopped` and a health check; Postgres, Redis and Caddy data use named volumes.
  Hostnames come from one setting, `SITE_HOST` (e.g. `140-238-10-20.sslip.io`): the store at
  `SITE_HOST`, the admin at `admin.SITE_HOST`, the store API at `api.SITE_HOST`. The storefront
  host is behind Caddy `basic_auth` (one shared password) except `/healthz`. Locally,
  `SITE_HOST=localhost` and Caddy uses its internal CA.
  Each service has both `image:` (GHCR) and `build:`; servers run
  `docker compose pull && docker compose up -d --no-build`, so they never build.
- **HTTPS risk and mitigation**: `sslip.io` is not on the Public Suffix List (checked
  2026-12-05), so Let's Encrypt counts every `*.sslip.io` name worldwide against one registered
  domain (50 certificates per 7 days), which is often exhausted. Caddy's default issuers are
  Let's Encrypt with automatic fallback to ZeroSSL, which has no such shared limit; `ACME_EMAIL`
  is set so the fallback works. Certificates persist in the Caddy volume, so restarts don't
  re-issue. Moving to the real domain later is a `SITE_HOST` change plus DNS (FR-035).
- **Alternatives**: Let's Encrypt IP-address certificates (GA January 2026, 6-day lifetime, but
  only one host, so admin/API would need ports or paths; a Caddy issue reported errors);
  a self-signed certificate (browser warnings); buying the domain now (Adel chose to wait).

## R15. Backups

- **Decision**: A small `casamia-backup` image (from `postgres:16-bookworm` for a matching
  `pg_dump`, plus `rclone` and `supercronic`). Every night at 03:00 Egypt time: `pg_dump -Fc` →
  upload to the private R2 bucket as `postgres/YYYY/MM/casamia-<UTC timestamp>.dump`, then
  `rclone delete --min-age 30d`, then a success ping to `BACKUP_HEARTBEAT_URL` (a `/fail` ping
  with the exit code on error). `restore.sh <object>` restores with
  `pg_restore --clean --if-exists`. The image is built by CI like the others.
- **Rationale**: FR-032/FR-033; retention lives in our script, so it works on any S3-compatible
  store, not just R2 lifecycle rules.
- **Alternatives**: A community backup image (no heartbeat control; another supply-chain
  dependency); R2 lifecycle rules for retention (provider-specific).

## R16. Outside monitoring

- **Decision**: UptimeRobot free plan for two HTTP monitors (`https://SITE_HOST/healthz`,
  `https://admin.SITE_HOST/health`), 5-minute interval, email alerts for down and up.
  Healthchecks.io free "Hobbyist" plan for one backup check (period 1 day, grace 2 hours).
  Both are referenced only by URLs in settings, so either can be swapped without code changes.
- **Rationale**: Clarification Q3; both run off-server. UptimeRobot's help centre now says the
  free plan allows commercial use (terms update in May 2026); Healthchecks.io's free plan
  includes 20 checks.
- **Alert timing** (FR-036 as amended 2026-12-05): an email no later than 15 minutes after the
  store stops answering. UptimeRobot alerts after its own confirmation re-check, well inside
  that, so no alert delay needs to be configured; the runbook records the setting used.
- **Alternatives**: Better Stack free (10 monitors + 10 heartbeats in one account; its free terms
  could not be confirmed); a GitHub Actions cron (unreliable timing, uses private-repo minutes).

## R17. CI and images

- **Decision**: GitHub Actions.
  - `ci.yml` (pull requests and pushes to main): `checks` (frozen install, lint, type check, unit
    tests, build both apps), `backend-integration` (Postgres 16 and Redis 7 service containers;
    runs the setup twice), `e2e` (pinned Playwright container: screenshots, axe, behaviour),
    `lighthouse` (median of 3 mobile runs, LCP ≤ 2.5 s), `docker-build` (amd64 build of the three
    images, no push).
  - `images.yml` (push to main): builds `casamia-storefront`, `casamia-backend`,
    `casamia-backup` for `linux/amd64` and `linux/arm64`, pushes to GHCR with tags `sha-<short>`
    and `main`. Native per-architecture jobs merged into one manifest; the arm64 job runs on
    `ubuntu-24.04-arm` when the repository variable `ARM_RUNNER` is set, otherwise under QEMU on
    the amd64 runner. BuildKit cache in GitHub Actions cache.
  - `update-screenshots.yml` (manual, on a branch): regenerates the reference screenshots in the
    same Playwright container and commits them to that branch.
- **Rationale**: FR-028 to FR-031, FR-037. The repo is private, and GitHub's September 2026
  changelog limits arm64 runners to Team and Enterprise plans (a January 2026 changelog said free
  minutes applied), so the plan works either way. Tagging by commit lets the server pin a
  release; `main` is the convenient latest.
- **Verify**: the first `images.yml` run's duration against SC-010 (30 minutes). If QEMU is too
  slow, set `ARM_RUNNER` (Team plan) or move the JavaScript build to a `$BUILDPLATFORM` stage.

## R18. The design guard (screenshots)

- **Decision**: Playwright `toHaveScreenshot` (full page) of `/en` and `/ar` at 390, 1440 and
  2560 px (six references), with `reducedMotion: 'reduce'` and `animations: 'disabled'` so each
  slideshow sits on its first photo, after fonts and images have loaded. Rendered only inside the
  pinned Playwright Docker image (locally too, via a script) so pixels are stable. Tolerance:
  per-pixel colour threshold 0.2 and at most 0.01% differing pixels: catches any visible colour or
  spacing change, ignores anti-aliasing noise (SC-013). References live in git; the
  `update-screenshots` workflow regenerates them and Adel approves by reviewing GitHub's image diff
  in the pull request. For the first approval, `pnpm --filter storefront compare:mockup` renders
  the mockup and the homepage side by side at the three widths into an HTML report.
- **Rationale**: Clarification Q4. The PR review is the approval step that already exists
  (Constitution workflow).
- **Alternatives**: A hosted visual-testing service (cost, sends screenshots of placeholder photos
  to a third party); comparing against the mockup on every PR (rejected by Adel).

## R19. Tests, lint and types

- **Decision**: Vitest for the storefront and packages (unit); Medusa's Jest setup with
  `@medusajs/test-utils` for backend integration; Playwright + `@axe-core/playwright` for e2e and
  accessibility (zero serious or critical); Lighthouse CI for LCP. ESLint flat config
  (typescript-eslint strict, Next plugin, jsx-a11y) run through the ESLint CLI (Next 16 removed
  `next lint`); Prettier; TypeScript `strict` in a shared `tsconfig.base.json` that every
  workspace extends (a workspace may override module settings, never strictness). Playwright and
  Lighthouse run the same standalone server the image runs (not `next start`), with
  `outputFileTracingRoot` set to the repository root, so screenshots and LCP measure what ships.
- **Rationale**: Constitution V (type checks and lint everywhere; tests where they pay off) and
  the spec's success criteria.

## R20. Copy

- **Decision**: All homepage text lives in `apps/storefront/messages/en.json` and `ar.json` with
  identical keys (unit test). Claude writes refined copy for both languages under FR-038; one
  test fails if "Cairo" or "القاهرة" appears in any message. The top-bar payment line is rewritten
  so it is true for both furniture requests and ready-to-ship items (for example "Furniture: pay
  nothing until we confirm your order"), for Adel's approval. Settings-driven values (WhatsApp
  number, Instagram, showroom address and hours, staging password) never appear in messages.

## Sources

- [Medusa: Use pnpm with Medusa (monorepo section)](https://docs.medusajs.com/learn/configurations/pnpm/index.html.md)
- [Medusa: pnpm troubleshooting](https://docs.medusajs.com/resources/troubleshooting/pnpm/index.html.md)
- [Medusa: Translation Module (enabled by default since v2.22.7; supported models)](https://docs.medusajs.com/resources/commerce-modules/translation/index.html.md)
- [Medusa: Store locales](https://docs.medusajs.com/resources/commerce-modules/store/locales/index.html.md)
- [Medusa: Next.js starter on Node 25+ issues](https://docs.medusajs.com/resources/troubleshooting/nextjs-node-25/index.html.md)
- [Rigby: Node.js security update for Medusa stores](https://www.rigbyjs.com/blog/nodejs-security-update-october-2026-medusa)
- [Medusa 2.23.0 release summary](https://newreleases.io/project/npm/@medusajs/medusa/release/2.23.0)
- [next-intl: proxy / middleware routing](https://next-intl.dev/docs/routing/middleware)
- [next-intl with Next.js 16 proxy](https://www.buildwithmatija.com/blog/next-intl-nextjs-16-proxy-fix)
- [Public Suffix List (raw list checked for sslip.io)](https://publicsuffix.org/list/)
- [Let's Encrypt rate limits](https://letsencrypt.org/docs/rate-limits/)
- [Let's Encrypt: 6-day and IP certificates GA](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability.html)
- [Caddy issue #7399 (IP certificates)](https://github.com/caddyserver/caddy/issues/7399)
- [GitHub: arm64 standard runners in private repositories (Jan 2026)](https://github.blog/changelog/2026-01-29-arm64-standard-runners-are-now-available-in-private-repositories)
- [GitHub: arm64 runners generally available (Sep 2026)](https://github.blog/changelog/2026-09-03-github-actions-arm64-linux-and-windows-runners-are-now-generally-available/)
- [UptimeRobot: who should use the free plan](https://help.uptimerobot.com/en/articles/11604710-who-should-use-uptimerobot-s-free-plan)
- [Healthchecks.io pricing](https://healthchecks.io/pricing)
