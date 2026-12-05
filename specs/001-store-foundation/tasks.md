---

description: "Task list for the Store Foundation feature"
---

# Tasks: Store Foundation

**Input**: Design documents from `/specs/001-store-foundation/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (routes, settings,
services, ci), quickstart.md

**Tests**: Included. The spec makes automated checks part of the feature (FR-029, FR-037,
SC-004, SC-013), contracts/ci.md names the suites, and data-model.md defines the validation
tests. Unit tests for pure helpers are written first and must fail before the helper exists.

**Decision made during /speckit-tasks (Adel, 2026-12-05)**: storefront pages are **rendered on
request**, not pre-rendered when the image is built. The server's `.env` then reaches the page,
as FR-009, FR-030 and Constitution VI require. Next.js fixes `NEXT_PUBLIC_*` values at build
time, so the storefront settings lose that prefix: `WHATSAPP_NUMBER`, `INSTAGRAM_URL`,
`MEDUSA_PUBLISHABLE_KEY`. research.md R3, plan.md, contracts/ and data-model.md record this.

**Organization**: Tasks are grouped by user story so each story can be built and checked on its
own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to (US1 to US6)
- Paths are relative to the repository root (pnpm monorepo per plan.md: `apps/storefront`,
  `apps/backend`, `packages/*`, `deploy/`, `docs/`, `.github/workflows/`)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Branch, monorepo root, shared tooling and the settings example

- [X] T001 Create and switch to the git branch `001-store-foundation` from `main` before any other task (specs/001-store-foundation/plan.md, Constitution Check, "Development workflow" row)
- [X] T002 Create the root package.json: `private: true`, `packageManager` with the exact pnpm version, `engines.node` `>=24 <25`, and scripts `lint`, `typecheck`, `test`, `build` and `format` that run `pnpm -r` (with `check:pinned` from T008 run inside `lint`)
- [X] T003 [P] Create pnpm-workspace.yaml (`apps/*`, `packages/*`) and .npmrc with `save-exact=true` plus the four Medusa `public-hoist-pattern` entries listed in research.md R1
- [X] T004 [P] Create .node-version (exact Node 24 LTS version, research.md R2) and .gitignore (node_modules, .next, .medusa, dist, coverage, test-results, playwright-report, .lighthouseci, `.env` and `.env.*` but not `.env.example`)
- [X] T005 [P] Create tsconfig.base.json, which every workspace's tsconfig extends: `strict: true`, `noUncheckedIndexedAccess`, `target ES2023`, `moduleResolution bundler`, `isolatedModules`. A workspace may override module settings but never turns strict options off (research.md R19, Constitution "TypeScript strict mode everywhere")
- [X] T006 [P] Create eslint.config.mjs (flat config: typescript-eslint strict for all workspaces; `@next/eslint-plugin-next` and `eslint-plugin-jsx-a11y` scoped to apps/storefront), prettier.config.mjs and .prettierignore; `lint` uses the ESLint CLI, not `next lint` (research.md R19)
- [X] T007 [P] Create .env.example listing every key in specs/001-store-foundation/contracts/settings.md, grouped as in the contract, each with a one-line description and a safe example, secrets left empty; the `S3_*` keys carry clearly fake development values (e.g. `S3_ENDPOINT=http://localhost:9999`, `S3_MEDIA_BUCKET=dev-media`, `S3_ACCESS_KEY_ID=dev`) so the backend starts locally without R2 (FR-025, contracts/settings.md "Object storage")
- [X] T008 [P] Create scripts/check-pinned-deps.mjs: read every package.json in the workspace and exit non-zero on any dependency version that is not exact (`^`, `~`, `*`, `x`, ranges, `latest`; `workspace:*` is allowed). Register it as the root script `check:pinned` (FR-031)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Design tokens and the storefront shell (i18n routing, layout, styles, test runners)

**⚠️ CRITICAL**: US1 and US2 cannot start until this phase is complete. US3 needs only Phase 1.

- [X] T009 [P] Create packages/design-tokens/package.json (`@casamia/design-tokens`, exports `./tokens.css` and `./tokens.ts`) and packages/design-tokens/tokens.css with a Tailwind 4 `@theme` block: colours paper `#f3efe9`, paper2 `#ebe6de`, ink `#1d1b18`, mute `#6b655f` (darkened from the mockup's `#77716a` for WCAG AA, Adel 2026-12-05), line `#d9d2c7`; serif, sans and arabic font families bound to the `next/font` CSS variables; ease `cubic-bezier(.22,.61,.36,1)`; breakpoints `mobile` (max 1000 px) and `large` (min 1800 px); gutter 48 px / 18 px; content max 1800 px (docs/homepage-design.md "Tokens", Constitution IV)
- [X] T010 [P] Create packages/design-tokens/tokens.ts exporting the same values as typed constants for scripts and tests
- [X] T011 Scaffold apps/storefront: package.json with exact versions (next 16.5.x, react and react-dom 19, next-intl 4, tailwindcss 4 with @tailwindcss/postcss, vitest, @playwright/test, @axe-core/playwright, @lhci/cli; workspace dependency `@casamia/design-tokens`; scripts `dev`, `build`, `start` (runs scripts/start-standalone.mjs), `typecheck`, `lint`, `test:unit`, `test:e2e`, `lighthouse`, `compare:mockup`), apps/storefront/scripts/start-standalone.mjs (copies `.next/static` and `public/` next to the standalone `server.js` exactly as the Dockerfile does, then starts `node server.js` on `PORT`), apps/storefront/tsconfig.json (extends ../../tsconfig.base.json, `@/*` → `src/*`) and apps/storefront/postcss.config.mjs
- [X] T012 Create apps/storefront/next.config.ts: `output: 'standalone'`, the next-intl plugin pointing at src/i18n/request.ts, `images.formats ['image/avif','image/webp']` with device sizes up to 2560, `transpilePackages ['@casamia/design-tokens']`, `poweredByHeader: false`, and `outputFileTracingRoot` set to the repository root so the standalone build includes the workspace packages (research.md R3, R6)
- [X] T013 [P] Create apps/storefront/src/i18n/routing.ts (`locales ['en','ar']`, `defaultLocale 'en'`, `localePrefix 'always'`, `localeDetection true`, `localeCookie false`), apps/storefront/src/i18n/navigation.ts (`createNavigation(routing)`) and apps/storefront/src/i18n/request.ts (loads `messages/{locale}.json`) per research.md R3
- [X] T014 Create apps/storefront/src/proxy.ts with next-intl's middleware and a matcher that skips `/healthz`, `/robots.txt`, `/_next`, `/img` and any path with a file extension (research.md R3; Next 16 names the file `proxy.ts`)
- [X] T015 [P] Create apps/storefront/src/lib/site-settings.ts: an async `getSiteSettings()` that first awaits `connection()` from `next/server`, so every page that uses it renders on request. It returns `whatsappNumber`, `instagramUrl` and `robotsNoindex` (default `true`), read from data-model.md `Site settings.WHATSAPP_NUMBER`, `Site settings.INSTAGRAM_URL` and `Site settings.ROBOTS_NOINDEX`. Empty values become `null`, and callers then show the `#` placeholder (FR-009)
- [X] T016 [P] Create apps/storefront/src/styles/globals.css: `@import "tailwindcss"` and the design-tokens tokens.css; body on paper with ink text in the sans family at the mockup's sizes; `:lang(ar)` switches text and headings to IBM Plex Sans Arabic (headings weight 300); a visible `:focus-visible` outline; the `.u` link (1 px bottom border); a content container capped at 1800 px with the token gutters; larger type at `large`; reveal styles active only under `html.js`. Logical properties only (research.md R4, R5, R7)
- [X] T017 Create apps/storefront/src/app/[locale]/layout.tsx as the shell: validate the locale with `hasLocale` (else `notFound()`); set `<html lang dir>` (`rtl` for `ar`); load the next/font/google families from research.md R5 (Cormorant Garamond 300/400/500/italic 300, Hanken Grotesk 300/400/500, IBM Plex Sans Arabic 300/400; `display: swap`; Latin and Arabic subsets) as CSS variables; add `NextIntlClientProvider`, globals.css, and a small inline script that adds `js` to `<html>` before first paint. No `generateStaticParams`, because pages render on request (research.md R3)
- [X] T018 [P] Create apps/storefront/src/app/healthz/route.ts returning `200 {"status":"ok"}` without calling the backend (contracts/routes.md "Health endpoints", FR-027)
- [X] T019 [P] Create apps/storefront/messages/en.json and apps/storefront/messages/ar.json containing the top-level sections from the data-model.md `Copy catalogue` message-files bullet (`topBar`, `header`, `hero`, `sale`, `rooms`, `storage`, `textilesDecor`, `picked`, `madeToMeasure`, `showroom`, `footer`, `booking`, `newsletter`, `comingSoon`, `notFound`, `common`) as empty objects; T036 and T073 fill them
- [X] T020 [P] Create apps/storefront/vitest.config.ts (node environment, `tests/unit/**/*.test.ts`, `@/` alias)
- [X] T021 [P] Create apps/storefront/playwright.config.ts: `webServer` runs the production build with the standalone server (`pnpm start`, the same server the image runs) on port 3000 with test values for `WHATSAPP_NUMBER` and `INSTAGRAM_URL` and `ROBOTS_NOINDEX=true`; `testDir tests/e2e`; Chromium projects: `desktop` at 1440 px runs every spec except visual, `phone` at 390 px runs only tests tagged `@phone` (Menu, Bag), and `visual` runs only visual.spec.ts, which sets its own three widths (390, 1440, 2560 px) so screenshots alone run at all three. Every spec file belongs to at least one project, and `pnpm test:e2e` and the CI `e2e` job run all three projects; `toHaveScreenshot` defaults `threshold: 0.2`, `maxDiffPixelRatio: 0.0001`, `animations: 'disabled'`; `snapshotPathTemplate '{testDir}/__screenshots__/{arg}{ext}'` (contracts/ci.md "Design guard")
- [X] T022 Create apps/storefront/tests/unit/logical-properties.test.ts that scans `src/**/*.{ts,tsx,css}` and fails on physical classes or properties (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`, `border-l`, `border-r`, `rounded-l`, `rounded-r`, `margin-left`, `margin-right`, `padding-left`, `padding-right`, `left:`, `right:`, `border-left`, `border-right`, `text-align: left|right`). A marker comment allows a reviewed exception (research.md R4, Constitution III)

**Checkpoint**: `pnpm --filter storefront build` passes; `/en` and `/ar` render the empty shell
with the right `lang` and `dir`; `/healthz` returns ok; unit tests pass.

---

## Phase 3: User Story 1 - See the Casamia homepage in English (Priority: P1) 🎯 MVP

**Goal**: The English homepage at `/en` reproduces design/homepage-mockup.html section by
section (photos, tokens, type, quiet motion, booking drawer, newsletter), with refined copy,
"coming soon" pages for unbuilt links and a not-found page.

**Independent Test**: `pnpm --filter storefront compare:mockup` shows the mockup and `/en`
side by side at 390, 1440 and 2560 px with no difference in layout, colour, type or motion;
`home-en`, `motion-off` and `a11y` e2e specs pass; median LCP ≤ 2.5 s (quickstart.md §2).

### Tests for User Story 1 ⚠️

> Write these first; the unit tests must fail until T032–T035 exist.

- [X] T023 [P] [US1] Create apps/storefront/tests/unit/format-price.test.ts: `formatPrice(48000,'en')` → `EGP 48,000`, `formatPrice(48000,'ar')` → `48,000 ج.م`, no decimals, Western digits only, no Unicode direction marks (research.md R9, FR-017)
- [X] T024 [P] [US1] Create apps/storefront/tests/unit/egypt-mobile.test.ts: accepts `010 1234 5678`, `1012345678`, `01112345678`, `01212345678`, `01512345678`; rejects `01312345678`, bodies one digit short or long, letters and empty input (data-model.md `Booking request.mobile`)
- [X] T025 [P] [US1] Create apps/storefront/tests/unit/booking-days.test.ts: from a fixed instant, returns exactly 12 consecutive days starting tomorrow in `Africa/Cairo` time, Fridays included, default index 1; near midnight UTC the Egypt date wins; labels use Western digits for `en-GB` and `ar-EG-u-nu-latn`; times are exactly 11:00, 13:00, 15:00, 17:00 and 19:00 with 15:00 as default (data-model.md `Booking request.day`, `Booking request.time`)
- [X] T026 [P] [US1] Create apps/storefront/tests/unit/planned-routes.test.ts: every planned path in specs/001-store-foundation/contracts/routes.md (including `storage/shoe-cabinets`, the `help/*` paths and the four placeholder product slugs) is recognised, unknown paths are not, and every link target in the `links` map is `/` or a planned path
- [X] T027 [P] [US1] Create apps/storefront/tests/unit/messages.test.ts: in every apps/storefront/messages/*.json, no empty string values, no `Cairo` or `القاهرة` in any value (case-insensitive), and no price written into text (data-model.md `Copy catalogue.Rules`, FR-020, SC-006)
- [X] T028 [P] [US1] Create apps/storefront/tests/e2e/home-en.spec.ts for spec US1 acceptance 1–7 and quickstart.md §2: the eleven sections in order; while the sale is on, the top bar shows only the sale line and the four rotating lines are hidden, as in the mockup; the hero moves to slide 2 after about 8 s and the counter reads 02; a progress bar click jumps to its slide; after scrolling past the hero the header turns solid and the WhatsApp button appears; the booking drawer works by keyboard. In the drawer, an empty send shows a message with focus on the name, an invalid mobile shows a message with focus on the mobile, and a valid send shows the thank-you with place, day, time and mobile. Escape, Close and a backdrop click each close it and return focus to the opener. The newsletter shows a message for an invalid email, then the thank-you for a valid one. "Living", "Search" and "Bag (0)" open "coming soon" pages with status 200, where the header is solid paper with ink text and the WhatsApp button is visible without scrolling. `/en/nope` returns 404 with links to `/en` and `/ar`. At 390 px (tagged `@phone`) the header shows "Menu" and "Bag (0)", and the menu panel opens and closes. At 320 px and 3200 px the homepage has no horizontal scroll (`scrollWidth` ≤ viewport width) and its content is no wider than 1800 px (spec Edge cases)
- [X] T029 [P] [US1] Create apps/storefront/tests/e2e/motion-off.spec.ts: with `reducedMotion: 'reduce'`, after 10 s the hero and the sale banner are still on their first photo, no CSS animation is running and every section is fully visible; with JavaScript disabled, all text is visible and the first hero photo shows (FR-004, SC-005, spec Edge cases)
- [X] T030 [P] [US1] Create apps/storefront/tests/e2e/a11y.spec.ts: run `@axe-core/playwright` on `/en` (drawer closed and open), one `/en` coming-soon page and `/en/nope`; zero serious or critical violations (SC-004)

### Implementation for User Story 1

- [X] T031 [P] [US1] Copy every photo from design/img/ to apps/storefront/public/img/ and add apps/storefront/public/img/PLACEHOLDER.md listing each file and where it is used, and stating that all are placeholders to be replaced by Casamia's photoshoot before launch (Constitution IV, research.md R6)
- [X] T032 [P] [US1] Implement apps/storefront/src/lib/format-price.ts per research.md R9 (en-US digit grouping, no decimals, `EGP {n}` / `{n} ج.م`) so T023 passes
- [X] T033 [P] [US1] Implement apps/storefront/src/lib/egypt-mobile.ts (`isEgyptMobile`, `normaliseEgyptMobile`) per data-model.md `Booking request.mobile` so T024 passes
- [X] T034 [P] [US1] Implement apps/storefront/src/lib/booking-days.ts (`getBookingDays(now, locale)` with `Intl.DateTimeFormat` in `Africa/Cairo`, `BOOKING_TIMES`, the defaults) per data-model.md `Booking request.day` and `Booking request.time` and research.md R8 so T025 passes
- [X] T035 [P] [US1] Implement apps/storefront/src/lib/planned-routes.ts: the planned path list from specs/001-store-foundation/contracts/routes.md, `isPlannedPath(segments)`, and a `links` map giving every header, card and footer link its target, so T026 passes
- [X] T036 [US1] Write the full English copy in apps/storefront/messages/en.json per data-model.md `Copy catalogue.Rules`, FR-038 and research.md R20. Start from the mockup's wording (docs/homepage-design.md "Sections", the mockup's hero captions) and refine it. The nav says "Made to measure" and the footer Help link "Made-to-measure orders". The top-bar payment line must be true for both furniture requests and ready-to-ship items. Room piece counts and product prices are numbers. Include a description for every photo (`common.alt.*`), every booking question, option, label and error, and thank-you templates with `{name}`, `{place}`, `{day}`, `{time}` and `{mobile}`. Also include the newsletter, coming-soon and not-found copy, and one key each for the showroom address and opening-hours placeholders (data-model.md `Site settings` row "showroom address and hours"). No "Cairo"
- [X] T037 [US1] Port the mockup's section-specific CSS into apps/storefront/src/styles/home.css: keyframes `kb`, `skb1`–`skb3`, `sfill`, `bar`; the top-bar fade; hero slides, caption and progress bars; the sale frame's inset-to-full expansion, line rise-in and counter; `.reveal` and `.up` transitions under `html.js` only; the card image hover zoom (scale 1.03 over 1.6 s); parallax and drift; the `min-width:1800px` and `max-width:1000px` rules; and the mockup's `prefers-reduced-motion` block. Use token variables only and logical properties only. Multiply horizontal translations by a `--dir` variable (1 in LTR) so US2 can mirror them (research.md R4, R7)
- [X] T038 [P] [US1] Create apps/storefront/src/components/motion/usePrefersReducedMotion.ts (subscribes to the media query; safe default on the server)
- [X] T039 [P] [US1] Create apps/storefront/src/components/motion/useSlideshow.ts: returns `{index, go(n)}` for a given interval (8000 ms hero, 6500 ms sale); `go` restarts the timer; no auto-advance under reduced motion (research.md R7, FR-003, FR-004)
- [X] T040 [P] [US1] Create apps/storefront/src/components/motion/useHeaderSolid.ts: `true` once `scrollY > innerHeight * 0.7`, passive scroll listener (the mockup's `sol()`); on pages without a hero photo (every page except the homepage `/` in this feature, judged from next-intl's `usePathname`) it is `true` from the start
- [X] T041 [P] [US1] Create apps/storefront/src/components/motion/useReveal.ts: an IntersectionObserver that adds `in` with the mockup's thresholds (.08 default; .15 with a `-6%` bottom margin for headings; .12 for card groups) and a 0.12 s stagger per grid child; does nothing under reduced motion, so content stays visible
- [X] T042 [P] [US1] Create apps/storefront/src/components/motion/useParallax.ts: requestAnimationFrame on a passive scroll listener for `.plx` and `.drift` elements as in the mockup; off under reduced motion
- [X] T043 [P] [US1] Create apps/storefront/src/components/motion/useSaleFrame.ts: adds `in` at 40% visibility and drives the sale frame's inset-to-full-width expansion on scroll with requestAnimationFrame (the mockup's second script); off under reduced motion
- [X] T044 [P] [US1] Create the shared UI pieces in apps/storefront/src/components/ui/: HeadRow.tsx (serif title at inline-start, small `.u` link at inline-end), PhotoCard.tsx (`next/image` with `fill`, `sizes` and `objectPosition` props, a paper2 background so a failed photo keeps the card's shape, caption slots), UnderlineLink.tsx (next-intl `Link` with `.u`) and Button.tsx (outlined and solid, as the mockup's `.btn`)
- [X] T045 [US1] Create apps/storefront/src/components/booking/BookingProvider.tsx (context with `open(where?)` that remembers the opener element) and apps/storefront/src/components/booking/BookingLink.tsx (every "Book a free consultation" link; optional `where` preset; without JavaScript it is a plain link to `/{locale}/showroom`)
- [X] T046 [P] [US1] Create apps/storefront/src/components/booking/DayPicker.tsx: single-choice day buttons from `getBookingDays` with radiogroup semantics and arrow-key movement, defaulting to the second day (data-model.md `Booking request.day`)
- [X] T047 [US1] Create apps/storefront/src/components/booking/BookingDrawer.tsx. Use a native `<dialog>` opened with `showModal()` that slides in from the inline-end side with `@starting-style`, with focus moving to the full-name field when it opens. It closes on Close, on Escape and on a backdrop click, then returns focus to the opener. Fields and rules follow data-model.md exactly: `Booking request.meet at` (each option with its mockup photo from `.bk-where`), `Booking request.planning`, `Booking request.day` (DayPicker), `Booking request.time`, `Booking request.full name`, `Booking request.mobile` (with the `+20` prefix shown), `Booking request.email` and `Booking request.note`. On send, invalid fields get inline messages with `aria-invalid` and `aria-describedby`, and focus moves to the first invalid field. A valid send shows the thank-you summary (place, day, time, mobile) and nothing leaves the browser. The states follow the data-model.md `Booking request` state flow (FR-010–FR-012)
- [X] T048 [P] [US1] Create apps/storefront/src/components/layout/TopBar.tsx: the 36 px bar with its hairline; while the sale is on (one switch in the homepage content) only the sale line with "Shop the sale" shows and the four lines are hidden, as in the mockup's `sale-on` mode; with no sale the four lines fade every 4.5 s; under reduced motion the first line stays (FR-003)
- [X] T049 [P] [US1] Create apps/storefront/src/components/layout/LanguageSwitch.tsx: a link to the current path in the other locale via next-intl navigation, labelled in its own language with `lang` and `hrefLang` ("العربية" in IBM Plex Sans Arabic, or "English")
- [X] T050 [P] [US1] Create apps/storefront/src/components/layout/MobileMenu.tsx: a full-screen `<dialog>` panel opened by "Menu", with the header's links in the page's own type and colours, closing on Close and Escape with focus returned to "Menu"; this is new design for Adel's approval (FR-006)
- [X] T051 [US1] Create apps/storefront/src/components/layout/Header.tsx from the mockup's `#hd`: nav at inline-start (Rooms, Storage, Textiles & Decor, Made to measure, Showroom, Sale), the CASAMIA wordmark centred (Cormorant, letter-spacing .42em), and LanguageSwitch, Search, Account, Bag (0) at inline-end. It is transparent with white text over the hero and turns solid paper with ink text via useHeaderSolid; on pages without a hero it is solid from the start (spec Edge cases). At ≤ 1000 px it shows "Menu" (MobileMenu) and "Bag (0)" (FR-006)
- [X] T052 [P] [US1] Create apps/storefront/src/components/layout/NewsletterForm.tsx: checks data-model.md `Newsletter sign-up.email`, shows an inline message when it is invalid and a thank-you line in place of the field when it is valid; nothing is sent (FR-012)
- [X] T053 [US1] Create apps/storefront/src/components/layout/Footer.tsx from the mockup's `footer`: NewsletterForm; Shop, Help and Contact columns, with targets from planned-routes and WhatsApp and Instagram links from the settings the layout passes in (`#` when unset); the huge CASAMIA wordmark; a bottom row with "© 2026 Casamia", the payment badges ported from the mockup's `.pbs` SVGs (small, monochrome, outlined, with an aria-label from messages) and "Privacy · Terms"
- [X] T054 [P] [US1] Create apps/storefront/src/components/layout/WhatsAppButton.tsx: a floating button at the inline-end corner, shown once useHeaderSolid is true (so at once on pages without a hero), linking to `https://wa.me/<digits>` from its `whatsappNumber` prop (or `#`), with an accessible label from messages
- [X] T055 [P] [US1] Create apps/storefront/src/components/home/Hero.tsx from the mockup's `.hero`: four full-screen slides (v5-living, v4-hero1, v4-hero2, v4-hero-bed); only the first image gets `priority` and `fetchPriority="high"`, and the other three mount after first paint. Slides cross-fade and the caption changes 900 ms later. Add the two-line serif line, the `01 / 04` counter, and progress bars as buttons that jump to their slide; useSlideshow at 8000 ms (FR-003, FR-005)
- [X] T056 [P] [US1] Create apps/storefront/src/components/home/SaleBanner.tsx from the mockup's `.sale`: `aria-label`, three photos (sh-main, sale-2, sale-3) with the slow-zoom keyframes, useSlideshow at 6500 ms, counter and bars, the frame expansion via useSaleFrame, lines that rise in, "Shop the sale" and the until-date line
- [X] T057 [P] [US1] Create apps/storefront/src/components/home/Rooms.tsx from the mockup's `.rooms`: HeadRow "Rooms" with "All furniture", and four PhotoCards (Living, Bedroom, Dining, Outdoor) with piece counts from messages and `sizes` for the four-column grid
- [X] T058 [P] [US1] Create apps/storefront/src/components/home/Storage.tsx and apps/storefront/src/components/home/TextilesDecor.tsx from the mockup's `.td.stor` and `.td`: a HeadRow and two large PhotoCards each, keeping the mockup's `object-position` values
- [X] T059 [P] [US1] Create apps/storefront/src/components/home/PickedForYou.tsx from the mockup's `.pieces`: paper2 background, HeadRow with "View all", and four product cards with name, material line and a `formatPrice` price, each linking to its placeholder product slug
- [X] T060 [P] [US1] Create apps/storefront/src/components/home/MadeToMeasure.tsx from the mockup's `.besp`: the full-width workshop photo with its single line, then the designer spread (large photo with parallax, italic quote, attribution, consultation text and an outlined BookingLink "Book a free consultation")
- [X] T061 [P] [US1] Create apps/storefront/src/components/home/Showroom.tsx from the mockup's `.show`: centred title and line, the 16:9 editorial photo (1:1 at ≤ 1000 px) with parallax, and the Address | Opening hours row from messages
- [X] T062 [US1] Update apps/storefront/src/app/[locale]/layout.tsx: await `getSiteSettings()`, then render TopBar, Header, `{children}`, Footer, WhatsAppButton, and BookingProvider with BookingDrawer around every page; `generateMetadata` sets the title and description from messages
- [X] T063 [US1] Create apps/storefront/src/app/[locale]/page.tsx composing Hero, SaleBanner, Rooms, Storage, TextilesDecor, PickedForYou, MadeToMeasure and Showroom in the mockup's order, importing styles/home.css, with a small client `HomeMotion` wrapper that runs useReveal and useParallax
- [X] T064 [P] [US1] Create apps/storefront/src/components/ComingSoon.tsx (a quiet page in the homepage's grammar: serif title, one short line, a link home) and apps/storefront/src/app/[locale]/[...slug]/page.tsx, which renders it with status 200 for planned paths and calls `notFound()` otherwise (FR-007, contracts/routes.md)
- [X] T065 [P] [US1] Create apps/storefront/src/app/[locale]/not-found.tsx (localised, links to `/en` and `/ar`, status 404), plus a pass-through apps/storefront/src/app/layout.tsx and an English apps/storefront/src/app/not-found.tsx per next-intl's not-found setup (contracts/routes.md)
- [X] T066 [P] [US1] Create apps/storefront/lighthouserc.json (three mobile runs each of `/en` and `/ar` against the standalone server (`pnpm start`); assert median LCP ≤ 2500 ms) and wire the `lighthouse` script in apps/storefront/package.json (SC-003)
- [X] T067 [P] [US1] Create apps/storefront/tests/mockup/compare.ts and the `compare:mockup` script: serve design/ and the built storefront, capture both at 390, 1440 and 2560 px with reduced motion, and write a side-by-side HTML report to apps/storefront/test-results/mockup/ (research.md R18)
- [ ] T068 [US1] Run specs/001-store-foundation/quickstart.md §2 for `/en` and fix every difference that the compare report, T028–T030 or Lighthouse shows. Then put the report, the mobile Menu panel, the coming-soon page and a list of every copy line changed from the mockup in the pull request for Adel's approval (SC-001). Keep the mockup's placeholder product names unchanged (spec Clarifications)

**Checkpoint**: The English homepage is complete and approved; it runs locally with
`pnpm --filter storefront build && pnpm --filter storefront start`.

---

## Phase 4: User Story 2 - See the homepage in Arabic, right to left (Priority: P2)

**Goal**: `/ar` shows the same homepage fully in Arabic, mirrored, in IBM Plex Sans Arabic with
`48,000 ج.م` prices; the root address follows the browser's language every visit; the language
switch keeps the visitor on the same page.

**Independent Test**: Open `/ar` next to `/en` at three widths; `locale-routing`, `home-ar` and
`a11y` e2e specs and the message key-parity test pass (quickstart.md §3).

### Tests for User Story 2 ⚠️

- [X] T069 [P] [US2] Extend apps/storefront/tests/unit/messages.test.ts: en.json and ar.json have identical nested key sets, and every ICU placeholder in an English message appears in its Arabic twin (data-model.md `Copy catalogue.Rules`)
- [X] T070 [P] [US2] Create apps/storefront/tests/e2e/locale-routing.spec.ts: `/` with `Accept-Language: ar` → 307 to `/ar`; with `en-US` → `/en`; no `NEXT_LOCALE` cookie is set; after visiting `/ar`, an English browser opening `/` still lands on `/en`; `/fr` ends on the English 404 for an English browser and on the Arabic 404 for an Arabic browser, both with links to both homepages; the language switch on `/en/living` opens `/ar/living` and back; every page has the right `lang` and `dir` and `hreflang` links for `en`, `ar` and `x-default` (FR-014, FR-018, FR-019, research.md R3 "Verify")
- [X] T071 [P] [US2] Create apps/storefront/tests/e2e/home-ar.spec.ts for spec US2 acceptance 1–5: no Latin letters in visible text apart from CASAMIA, Visa, Mastercard, meeza, Apple Pay, valU and the "English" language switch (FR-015); no Eastern Arabic digits; a "Picked for you" price reads `48,000 ج.م`; body and headings use IBM Plex Sans Arabic (FR-016); the drawer slides in from the left edge and its messages and thank-you are in Arabic; the hero caption and counter are mirrored
- [X] T072 [US2] Extend apps/storefront/tests/e2e/a11y.spec.ts to `/ar`, the Arabic drawer, one Arabic coming-soon page and `/ar/nope` (SC-004)

### Implementation for User Story 2

- [X] T073 [US2] Write the full Arabic copy in apps/storefront/messages/ar.json with exactly the keys of en.json, refined per FR-038 rather than translated word for word, following data-model.md `Copy catalogue.Rules`: Western digits, prices as numbers, no "القاهرة", and every photo description and form message in Arabic (FR-015)
- [X] T074 [US2] Add `generateMetadata` alternates to apps/storefront/src/app/[locale]/page.tsx and apps/storefront/src/app/[locale]/[...slug]/page.tsx: `alternates.languages` for `en`, `ar` and `x-default` (→ the `/en` version), all pointing at the same path (FR-019, contracts/routes.md "Every HTML page")
- [X] T075 [US2] RTL pass over apps/storefront/src/styles/home.css and apps/storefront/src/components/: set `--dir: -1` under `[dir=rtl]`, then mirror the hero caption and counter block, the progress-bar fill origin, the sale-banner pan keyframes, the parallax drift and the drawer's slide direction. Replace the mockup's mobile `text-align:left` with `start`. Check `/ar` at 390, 1440 and 2560 px (FR-014)
- [X] T076 [US2] Tune Arabic type in apps/storefront/src/styles/globals.css: IBM Plex Sans Arabic 300 for Arabic headings at sizes that balance the English serif; no letter-spacing and suitable line heights on Arabic text. The CASAMIA wordmark keeps Cormorant and its .42em tracking (FR-016, spec Assumptions)
- [ ] T077 [US2] Run specs/001-store-foundation/quickstart.md §3, compare `/ar` with `/en` at the three widths, fix the differences, and add the Arabic page and copy to the pull request for Adel's approval (SC-002)

**Checkpoint**: Both homepages work and are approved; US1 still passes.

---

## Phase 5: User Story 3 - The owner opens an admin already set up for Egypt (Priority: P2)

**Goal**: A repeatable, idempotent Egypt setup creates the store (EGP, prices including 14% VAT),
the Egypt region and tax rate, the 27 governorate delivery zones, seven bilingual categories and
the owner admin.

**Independent Test**: From an empty database, run the setup twice and sign in as the owner: EGP,
Egypt, VAT 14%, 27 zones and 7 categories in both languages, nothing duplicated; the
`backend-integration` suite passes (quickstart.md §4).

### Tests for User Story 3 ⚠️

- [X] T078 [P] [US3] Create packages/egypt/tests/governorates.test.ts covering data-model.md `Governorates.Validation`: exactly 27 entries, `Governorates.ISO` unique and matching `^EG-[A-Z]{1,3}$`, every `Governorates.Arabic` non-empty, and `Governorates.English` equal to the list in spec FR-022
- [X] T079 [P] [US3] Create packages/egypt/tests/categories.test.ts: seven entries with data-model.md `Product categories.Rank` 1–7, unique `Product categories.Handle` values `living` … `decor`, and non-empty `Product categories.English` and `Product categories.Arabic`
- [X] T080 [P] [US3] Create apps/backend/integration-tests/setup-egypt.spec.ts with `medusaIntegrationTestRunner`, running the setup script twice. Assert: one store with the data-model.md `Store` values; one sales channel and one publishable key linked to it; one Egypt region (`eg`, `egp`, tax-inclusive, automatic taxes, Arabic name); one `eg` tax region with one default VAT rate of 14 and its Arabic name. Also one stock location linked to the channel and the `manual` provider, with one "Delivery in Egypt" fulfillment set holding 27 service zones. Each zone has one province geo zone whose code is its ISO code in lower case (e.g. `eg-c`), and `metadata.name_ar` and `metadata.iso`. There are no shipping options, seven top-level, active, public categories with Arabic translations, and exactly one user. When the owner's password changes between runs, the new password still signs in. On an empty database without `OWNER_EMAIL`, the setup fails with a clear message (spec US3 acceptance 1–5, FR-022, FR-023, contracts/ci.md `backend-integration`)

### Implementation for User Story 3

- [X] T081 [US3] Create the shared package: packages/egypt/package.json (`@casamia/egypt`, no `@medusajs/*` imports per research.md R1), packages/egypt/tsconfig.json, packages/egypt/vitest.config.ts and packages/egypt/src/index.ts re-exporting governorates and categories
- [X] T082 [P] [US3] Create packages/egypt/src/governorates.ts: a typed list of the 27 governorates with `iso`, `en` and `ar` exactly as data-model.md `Governorates.ISO`, `Governorates.English` and `Governorates.Arabic`, plus `provinceCode(iso)` returning the ISO code in lower case (`EG-C` → `eg-c`, `EG-ALX` → `eg-alx`) for the geo zones (data-model.md `Service zone.Fields`), so T078 passes
- [X] T083 [P] [US3] Create packages/egypt/src/categories.ts: the seven categories with `rank`, `handle`, `en` and `ar` exactly as data-model.md `Product categories.Rank`, `Product categories.Handle`, `Product categories.English` and `Product categories.Arabic`, so T079 passes
- [X] T084 [US3] Scaffold apps/backend for Medusa 2.23.2: apps/backend/package.json (exact `@medusajs/*` versions, workspace dependency `@casamia/egypt`, scripts `dev`, `build`, `start`, `typecheck`, `test:integration`, and `setup:egypt` = `medusa exec ./src/scripts/setup-egypt.ts`), apps/backend/jest.config.js and apps/backend/integration-tests/setup.js as in Medusa's starter, and apps/backend/tsconfig.json that extends ../../tsconfig.base.json (so strict stays on) and overrides only `module`, `moduleResolution` and any other option Medusa's build needs with the starter's values; `pnpm --filter backend build` and `typecheck` must pass in strict mode
- [X] T085 [US3] Create apps/backend/medusa-config.ts with these settings (research.md R11, contracts/settings.md):
  - `databaseUrl`, `redisUrl`, `workerMode` from `MEDUSA_WORKER_MODE`, `http` CORS from `STORE_CORS`, `ADMIN_CORS` and `AUTH_CORS`, plus `jwtSecret` and `cookieSecret`
  - `admin.disable` from `DISABLE_MEDUSA_ADMIN`, and `admin.backendUrl` `/` so one image works on any host
  - Redis modules for the event bus, workflow engine, locking and caching
  - the File Module with the S3 provider using `S3_ENDPOINT`, `S3_REGION`, the access keys, `S3_MEDIA_BUCKET` and `S3_MEDIA_PUBLIC_URL`, always configured (no local-disk fallback); verify that the backend starts with the fake development values, i.e. the provider only contacts storage on upload
  - the Translation Module left on
- [X] T086 [US3] Create apps/backend/src/setup/translations.ts: `ensureTranslation({reference, referenceId, localeCode, field, value})` creates a Translation Module record only when none exists for that key and never overwrites one (FR-023)
- [X] T087 [P] [US3] Create apps/backend/src/setup/store.ts: find or create per data-model.md `Store.name`, `Store.supported currencies`, `Store.supported locales` (confirm the exact locale codes against the store's locale list; English is the default) and `Store.default sales channel`. Do the same for `Sales channel.Natural key` and `Publishable API key.Natural key`, linking the key to the channel as `Publishable API key.Notes` says. Never update an existing record. Return the channel id and the publishable token
- [X] T088 [P] [US3] Create apps/backend/src/setup/region-tax.ts: find or create per data-model.md `Region.natural key`, `Region.countries`, `Region.currency`, `Region.prices include tax`, `Region.automatic taxes`, `Region.translations` (via ensureTranslation), `Tax region and rate.natural key`, `Tax region and rate.tax provider`, `Tax region and rate.default rate` and `Tax region and rate.translations`. Set `Store.default region` only when the store has none (research.md R13)
- [X] T089 [P] [US3] Create apps/backend/src/setup/delivery-zones.ts: find or create per data-model.md `Stock location.Natural key` and `Stock location.Fields`, its links to the sales channel and the `manual` fulfillment provider, `Fulfillment set.Natural key` and `Fulfillment set.Fields`, and one service zone per governorate from `@casamia/egypt` per `Service zone.Natural key` and `Service zone.Fields`. Ensure the default profile per `Shipping profile.Fields`. Create nothing for `Shipping options.Fields` (Constitution I: no fee guess)
- [X] T090 [P] [US3] Create apps/backend/src/setup/categories.ts: find or create the seven top-level, active, public categories from `@casamia/egypt` by data-model.md `Product categories.Handle`, with `Product categories.English` as the name and `Product categories.Rank` as the rank. Add the Arabic name per `Product categories.Arabic` via ensureTranslation
- [X] T091 [P] [US3] Create apps/backend/src/setup/owner.ts. When no user has the data-model.md `Owner admin.natural key` (`OWNER_EMAIL`), create the user and its email-and-password identity per `Owner admin.auth`, using Medusa's user and auth workflows, with `Owner admin.password` (`OWNER_INITIAL_PASSWORD`) and no role per `Owner admin.role`. If the user exists, do nothing. If either setting is missing when the user must be created, throw an error that names the missing key
- [X] T092 [US3] Create apps/backend/src/scripts/setup-egypt.ts (default export for `medusa exec`): run store → region-tax → delivery-zones → categories → owner, log "created" or "exists" for each record, print the publishable token for `MEDUSA_PUBLISHABLE_KEY`, and exit non-zero on any error (research.md R12)
- [X] T093 [US3] Run specs/001-store-foundation/quickstart.md §4 against local Postgres 16 and Redis 7 (`medusa db:migrate`, `pnpm --filter backend setup:egypt` twice, sign in to the admin) and `pnpm --filter backend test:integration`; put the Arabic governorate and category names in the pull request for Adel's review (data-model.md marks them as drafts)

**Checkpoint**: The backend runs locally with the Egypt setup done; the integration suite
passes.

---

## Phase 6: User Story 4 - Run the whole store with one command (Priority: P2)

**Goal**: One `docker-compose.yml` and one `.env` start caddy, storefront, the one-shot setup,
medusa-server, medusa-worker, postgres, redis and backup, on ARM or x86, surviving restarts.

**Independent Test**: On a clean machine, `cp .env.example .env`, `docker compose up -d --build`;
every service is healthy, the homepage (behind the password) and the admin open; restart and
reboot keep the data (quickstart.md §1).

### Implementation for User Story 4

- [ ] T094 [P] [US4] Create .dockerignore (node_modules, .next, .medusa, dist, test-results, playwright-report, .git, `.env*`, specs, design)
- [ ] T095 [P] [US4] Create apps/storefront/Dockerfile: multi-stage on a pinned `node:24.x-bookworm-slim`; corepack pnpm; `pnpm fetch` then an offline frozen install of the storefront's workspace dependencies; `next build`; the runtime stage runs as a non-root user with `.next/standalone`, `.next/static` and `public/`, on port 3000, with a `HEALTHCHECK` that fetches `/healthz`. No settings are baked in, because pages render on request (research.md R2, R3, R14)
- [ ] T096 [P] [US4] Create apps/backend/Dockerfile: multi-stage on the same pinned Node image; frozen install; `medusa build`. The runtime runs from `.medusa/server` as non-root. The default command is `medusa start`, with the role from `MEDUSA_WORKER_MODE`; a `setup` command runs `medusa db:migrate` and then `medusa exec` on the compiled setup script for the one-shot service. Check where `medusa build` puts it (most likely `.medusa/server/src/scripts/setup-egypt.js`) and use that exact path; T103 proves the one-shot container exits 0. A `HEALTHCHECK` probes `/health` in server mode (research.md R11, R12)
- [ ] T097 [P] [US4] Create deploy/backup/Dockerfile (from a pinned `postgres:16-bookworm`, adding pinned `rclone` and `supercronic`) and deploy/backup/crontab, which runs backup.sh on `BACKUP_SCHEDULE` in `TZ` per data-model.md `Backups.schedule` (research.md R15)
- [ ] T098 [P] [US4] Create deploy/backup/backup.sh following contracts/services.md "Backup job behaviour". Run `pg_dump` per data-model.md `Backups.format` and upload with rclone (S3 remote from the `S3_*` settings) to `s3://$S3_BACKUP_BUCKET/` under `Backups.object name`. After a successful upload, delete objects older than `BACKUP_RETENTION_DAYS` per `Backups.retention`, then ping `BACKUP_HEARTBEAT_URL`. On any failure, ping `…/fail` with the exit code and leave older backups untouched, per `Backups.signal`. Always write a status file with the time and the result
- [ ] T099 [P] [US4] Create deploy/backup/list.sh (backups newest first, with sizes) and deploy/backup/restore.sh `<object>` (downloads the object and runs `pg_restore --clean --if-exists` into `DATABASE_URL`; refuses to run without an object name) (contracts/services.md "Commands")
- [ ] T100 [P] [US4] Create deploy/backup/healthcheck.sh: healthy when supercronic is running and the status file is either absent (no scheduled run yet) or younger than 26 hours with result ok
- [ ] T101 [P] [US4] Create deploy/Caddyfile per contracts/routes.md "Hosts" and research.md R14:
  - global `email {$ACME_EMAIL}`
  - `{$SITE_HOST}`: `basic_auth` (user `casamia`, `{$STAGING_PASSWORD_HASH}`) on every path except `/healthz`; reverse proxy to `storefront:3000`
  - `admin.{$SITE_HOST}`: `/` redirects to `/app`; reverse proxy to `medusa-server:9000`
  - `api.{$SITE_HOST}`: reverse proxy to `medusa-server:9000` for the store API, customer auth and hooks paths only
  - every site adds `X-Robots-Tag: noindex, nofollow`
  - `localhost` uses Caddy's internal CA
- [ ] T102 [US4] Create docker-compose.yml with the eight services exactly as in contracts/services.md:
  - the three own images as `ghcr.io/${IMAGE_OWNER}/casamia-*:${IMAGE_TAG}`, each with a `build:` section
  - pinned `caddy:2.x`, `postgres:16.x` and `redis:7.x` (Redis with AOF on)
  - `restart: unless-stopped` and a health check on every long-running service
  - `depends_on` with `service_healthy` or `service_completed_successfully`
  - `medusa-setup` as a one-shot with `restart: "no"`
  - the worker with `MEDUSA_WORKER_MODE=worker` and `DISABLE_MEDUSA_ADMIN=true`
  - named volumes `pg_data`, `redis_data`, `caddy_data` and `caddy_config`
  - only Caddy publishes ports 80 and 443; all values come from `.env` (FR-024, FR-026)
- [ ] T103 [US4] Run specs/001-store-foundation/quickstart.md §1 on a clean x86 machine (the x86 half of spec US4 acceptance 4; T116 is the ARM half) with docker-compose.yml and fix anything that fails:
  - `cp .env.example .env`, then time `docker compose up -d --build` (under 15 minutes, SC-007)
  - every service is healthy and `medusa-setup` exited with 0
  - the homepage opens behind the password, and the admin sign-in opens
  - `docker compose restart` and a reboot bring everything back with the data intact
  - with the backend stopped, the homepage still loads (FR-027)

**Checkpoint**: The whole store runs from one command; US1–US3 work inside it.

---

## Phase 7: User Story 5 - Every change is checked and built for ARM and x86 (Priority: P3)

**Goal**: Five required checks on every pull request, including the screenshot guard; every
merge to `main` publishes the three images for `linux/amd64` and `linux/arm64` to GHCR.

**Independent Test**: A pull request with a type error is blocked; a token colour change fails
the screenshot check; after merge, both architectures are published with `sha-<short>` and
`main` tags (quickstart.md §5).

### Tests for User Story 5 ⚠️

- [X] T104 [P] [US5] Create apps/storefront/tests/e2e/visual.spec.ts: for `/en` and `/ar` at 390, 1440 and 2560 px with `reducedMotion: 'reduce'`, wait for `document.fonts.ready` and every image to load, then take a full-page `toHaveScreenshot('home-{locale}-{width}.png')` with the contracts/ci.md tolerance (research.md R18, FR-037)

### Implementation for User Story 5

- [X] T105 [P] [US5] Create scripts/playwright-docker.sh and the `test:e2e:docker` script in apps/storefront/package.json: run Playwright inside the pinned `mcr.microsoft.com/playwright` image (same version as `@playwright/test`), passing `--update-snapshots` through when asked (research.md R18)
- [X] T106 [US5] Create .github/workflows/ci.yml for pull requests and pushes to `main`, with jobs named exactly as below (contracts/ci.md, FR-029, SC-009):
  - `checks`: pnpm and Node from .node-version, `pnpm install --frozen-lockfile`, `pnpm lint` (including `check:pinned`), `pnpm typecheck`, unit tests, and a build of both apps
  - `backend-integration`: Postgres 16 and Redis 7 service containers and the fake `S3_*` development values from .env.example, then `pnpm --filter backend test:integration`
  - `e2e`: inside the pinned Playwright container, build and run every e2e spec including visual; upload the diff report as an artifact on failure
  - `lighthouse`: build, then `pnpm --filter storefront lighthouse`
  - `docker-build`: amd64 Buildx build of the three images, no push
  - all jobs: pnpm store cache, actions pinned to exact versions, concurrency that cancels superseded runs
- [X] T107 [P] [US5] Create .github/workflows/images.yml for pushes to `main` (contracts/ci.md "Images", FR-028, FR-030, research.md R17):
  - matrix: `casamia-storefront`, `casamia-backend` and `casamia-backup` × `linux/amd64` and `linux/arm64`
  - arm64 builds on `ubuntu-24.04-arm` when the repository variable `ARM_RUNNER` is set, otherwise under QEMU on the amd64 runner
  - each build pushes by digest; a merge job then creates one manifest per image in `ghcr.io/<owner, lower case>/`, tagged `sha-<short>` and `main`
  - BuildKit cache in the GitHub Actions cache; `packages: write` permission
- [X] T108 [US5] Create .github/workflows/update-screenshots.yml: manual `workflow_dispatch` on a branch that runs `test:e2e:docker --update-snapshots` for visual.spec.ts in the same pinned container and commits the PNGs in apps/storefront/tests/e2e/__screenshots__/ to that branch (contracts/ci.md "Design guard")
- [ ] T109 [US5] After Adel approves both homepages (T068, T077), run update-screenshots on the feature branch to commit the six references apps/storefront/tests/e2e/__screenshots__/home-{en,ar}-{390,1440,2560}.png; Adel reviews the image diff in the pull request (FR-037)
- [X] T110 [P] [US5] Add a "Pull-request checks" section to docs/runbook.md (create the file if it does not exist yet): the five required check names to enable in branch protection on `main`, how to refresh the screenshots, and how to pin a release with `IMAGE_TAG` (contracts/ci.md)
- [ ] T111 [US5] Run specs/001-store-foundation/quickstart.md §5:
  - a pull request with a type error is blocked by `checks`
  - a pull request that changes one token colour fails `e2e` with an image diff
  - after merge, images.yml publishes both architectures in under 30 minutes (SC-010; if QEMU is too slow, apply research.md R17 "Verify")
  - 10 re-runs of `e2e` on an unchanged pull request give no false failure (SC-013)
  - all checks finish in under 15 minutes (SC-009)

**Checkpoint**: Branch protection on `main` requires all five checks; images are in GHCR.

---

## Phase 8: User Story 6 - Staging on Oracle Cloud, backed up and easy to move (Priority: P3)

**Goal**: The store runs on the Oracle instance at a temporary `sslip.io` address over HTTPS,
the storefront behind one shared password and `noindex`, with nightly backups to R2, outside
monitors that email Adel, and a runbook that moves it in under an hour.

**Independent Test**: Follow the runbook to deploy, wait one night, check the backup, restore it
onto a second empty server and time the move (quickstart.md §6).

### Tests for User Story 6 ⚠️

- [ ] T112 [P] [US6] Create apps/storefront/tests/e2e/robots.spec.ts: with `ROBOTS_NOINDEX=true`, every page has `<meta name="robots" content="noindex, nofollow">` and `/robots.txt` disallows `/` for all agents (FR-034, contracts/routes.md)

### Implementation for User Story 6

- [ ] T113 [US6] Create apps/storefront/src/app/robots.ts (returns `Disallow: /` for all agents while `getSiteSettings()` reports `robotsNoindex`) and add `robots: { index: false, follow: false }` under the same setting to `generateMetadata` in apps/storefront/src/app/[locale]/layout.tsx (data-model.md `Site settings.ROBOTS_NOINDEX`, FR-034), so T112 passes
- [X] T114 [US6] Write these sections of docs/runbook.md (FR-033, FR-035):
  - "First deploy": on Oracle Ampere A1 with Ubuntu 24.04, open ports 80 and 443 in the VCN security list and in the instance's iptables. Install Docker Engine and the Compose plugin, then run `docker login ghcr.io` with a read-only token. Copy docker-compose.yml, deploy/Caddyfile and `.env`, and set `SITE_HOST=<ip-with-dashes>.sslip.io`. Make `STAGING_PASSWORD_HASH` with `caddy hash-password`, and set `ACME_EMAIL` so the ZeroSSL fallback works. Start with `docker compose pull && docker compose up -d --no-build`, then copy `MEDUSA_PUBLISHABLE_KEY` from the setup log
  - "Object storage": the R2 buckets `casamia-media` and the private `casamia-backups`, with one API token
  - "Update to a new release"
  - "Backups": run now, list and restore, using the exact commands from contracts/services.md
  - "Move to a new server": a checklist with time estimates that fits in under one hour
  - "Move to the real domain": only `SITE_HOST` and a DNS record change
- [X] T115 [US6] Add a "Monitors" section to docs/runbook.md: UptimeRobot free HTTP monitors for `https://SITE_HOST/healthz` and `https://admin.SITE_HOST/health` every 5 minutes, with email alerts for down and up. It must email within 15 minutes of the site going down; record the alert setting used (research.md R16 "Alert timing"). Add a Healthchecks.io check with a 1-day period and 2-hour grace; its ping URL becomes `BACKUP_HEARTBEAT_URL` (FR-032, FR-036)
- [ ] T116 [US6] Deploy staging by following docs/runbook.md "First deploy" on the Oracle instance (specs/001-store-foundation/quickstart.md §6 steps 1–2) and correct any runbook step that turns out wrong:
  - HTTPS works at `SITE_HOST` and `admin.SITE_HOST`
  - without the password no page or photo loads, and a wrong password asks again
  - every response carries `X-Robots-Tag: noindex, nofollow`
  - record in the pull request that this is the ARM half of spec US4 acceptance 4: the same docker-compose.yml as T103, running the published arm64 images on Ampere
- [ ] T117 [US6] Set up the monitors from docs/runbook.md and test them (quickstart.md §6 steps 3–4): stopping the storefront sends a "down" email within 15 minutes and starting it sends an "up" email; skipping one night's backup sends an email that morning (SC-012)
- [ ] T118 [US6] Move test (quickstart.md §6 step 5): on a second empty server, follow docs/runbook.md "Move to a new server" with the latest backup and time it (under one hour, SC-011); the owner signs in and sees the same data; record the timing in docs/runbook.md
- [ ] T119 [US6] After 7 nights, confirm 7 backups in the bucket and Healthchecks.io green; after 31 days, confirm the oldest is gone (specs/001-store-foundation/quickstart.md §6 step 6, SC-011, data-model.md `Backups.retention`)

**Checkpoint**: Staging is live, private, backed up, monitored and movable.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Documentation consistency, security and the final end-to-end validation

- [X] T120 [P] Update docs/homepage-design.md: record that the menu says "Made to measure" and the Help link "Made-to-measure orders" (header and footer lines, "Open design items"; spec Clarifications), that the booking days include Fridays (docs/decisions.md), and correct the Motion section: the mockup's hero changes every 8 s and 6.5 s is the sale banner
- [X] T121 [P] Update docs/README.md with the local development commands (`pnpm install`, storefront and backend dev servers, `docker compose up -d --build`) and links to docs/runbook.md and specs/001-store-foundation/
- [X] T122 Security pass over the repository: no secret or real `.env` value in git (`git grep`), `.env*` ignored except `.env.example`, Postgres, Redis and the Caddy admin endpoint not published, containers running as non-root where the image allows (Constitution "Security, Performance and Accessibility")
- [X] T123 Confirm that every Docker base image (Dockerfiles, docker-compose.yml), GitHub Action (.github/workflows/) and npm dependency (`pnpm check:pinned`) is pinned to an exact version (FR-031)
- [ ] T124 Run specs/001-store-foundation/quickstart.md §1–§6 end to end on the final branch, tick each expected result, and open the pull request for Adel with the approvals from T068, T077, T093 and T109

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Phase 1; blocks US1 and US2.
- **US1 (Phase 3)**: depends on Phase 2.
- **US2 (Phase 4)**: depends on US1 (same components, en.json keys, home.css).
- **US3 (Phase 5)**: depends on Phase 1 only; can run in parallel with Phase 2, US1 and US2.
- **US4 (Phase 6)**: depends on US1 (storefront app) and US3 (backend and setup script); the
  backup image (T097–T100) and Caddyfile (T101) can start any time after Phase 1.
- **US5 (Phase 7)**: depends on US1–US4 (the suites it runs and the Dockerfiles it builds);
  T109 also needs Adel's approvals from T068 and T077. Until T109, the `e2e` job fails on the
  missing references, as intended.
- **US6 (Phase 8)**: depends on US4 (compose, Caddy, backup) and US5 (images in GHCR, because
  the server never builds); T114–T115 can be written earlier.
- **Polish (Phase 9)**: depends on all stories.

### User Story Dependencies

```text
Phase 1 ──► Phase 2 ──► US1 ──► US2 ─────────┐
   │                     │                    ├──► US5 ──► US6 ──► Polish
   └──────────► US3 ─────┴──► US4 ────────────┘
```

### Within Each User Story

- Tests are written first; unit tests fail until their helper exists.
- US1: helpers (T032–T035) and copy (T036) and CSS (T037) before components; motion hooks
  before the components that use them; T045–T046 before T047; T049–T050 before T051; T052
  before T053; all layout pieces before T062; all sections before T063; T068 last.
- US3: T081 before T082–T083; T084–T085 before T086; T086 before T087–T091; T092 after all
  setup modules; T093 last.
- US4: T094–T101 before T102; T103 last.
- US5: T105 before T106 and T108; T108 before T109.
- US6: T112 before T113; T114 before T115; T116 before T117–T119.

### Parallel Opportunities

- Phase 1: T003–T008 together after T002.
- Phase 2: T009, T010, T013, T015, T016, T018, T019, T020, T021 together after T011–T012.
- US3 can be built by a second agent while US1 and US2 are in progress.
- Within stories, every task marked [P] can run together once its prerequisites are done.

---

## Parallel Example: User Story 1

```bash
# All US1 tests together:
Task: "T023 format-price test in apps/storefront/tests/unit/format-price.test.ts"
Task: "T024 egypt-mobile test in apps/storefront/tests/unit/egypt-mobile.test.ts"
Task: "T025 booking-days test in apps/storefront/tests/unit/booking-days.test.ts"
Task: "T026 planned-routes test in apps/storefront/tests/unit/planned-routes.test.ts"
Task: "T027 messages test in apps/storefront/tests/unit/messages.test.ts"
Task: "T028 English behaviour spec in apps/storefront/tests/e2e/home-en.spec.ts"
Task: "T029 motion-off spec in apps/storefront/tests/e2e/motion-off.spec.ts"
Task: "T030 accessibility spec in apps/storefront/tests/e2e/a11y.spec.ts"

# Helpers and photos together:
Task: "T031 photos in apps/storefront/public/img/"
Task: "T032 apps/storefront/src/lib/format-price.ts"
Task: "T033 apps/storefront/src/lib/egypt-mobile.ts"
Task: "T034 apps/storefront/src/lib/booking-days.ts"
Task: "T035 apps/storefront/src/lib/planned-routes.ts"

# Motion hooks together (T038–T043), then the homepage sections together:
Task: "T055 Hero.tsx"  Task: "T056 SaleBanner.tsx"  Task: "T057 Rooms.tsx"
Task: "T058 Storage.tsx + TextilesDecor.tsx"  Task: "T059 PickedForYou.tsx"
Task: "T060 MadeToMeasure.tsx"  Task: "T061 Showroom.tsx"
```

## Parallel Example: User Story 2

```bash
Task: "T069 key parity in apps/storefront/tests/unit/messages.test.ts"
Task: "T070 apps/storefront/tests/e2e/locale-routing.spec.ts"
Task: "T071 apps/storefront/tests/e2e/home-ar.spec.ts"
```

## Parallel Example: User Story 3

```bash
# Tests together:
Task: "T078 packages/egypt/tests/governorates.test.ts"
Task: "T079 packages/egypt/tests/categories.test.ts"
Task: "T080 apps/backend/integration-tests/setup-egypt.spec.ts"

# Setup modules together (after T086):
Task: "T087 apps/backend/src/setup/store.ts"
Task: "T088 apps/backend/src/setup/region-tax.ts"
Task: "T089 apps/backend/src/setup/delivery-zones.ts"
Task: "T090 apps/backend/src/setup/categories.ts"
Task: "T091 apps/backend/src/setup/owner.ts"
```

## Parallel Example: User Story 4

```bash
Task: "T095 apps/storefront/Dockerfile"
Task: "T096 apps/backend/Dockerfile"
Task: "T097 deploy/backup/Dockerfile + crontab"
Task: "T098 deploy/backup/backup.sh"
Task: "T099 deploy/backup/list.sh + restore.sh"
Task: "T100 deploy/backup/healthcheck.sh"
Task: "T101 deploy/Caddyfile"
```

## Parallel Example: User Story 5

```bash
Task: "T104 apps/storefront/tests/e2e/visual.spec.ts"
Task: "T105 scripts/playwright-docker.sh"
Task: "T107 .github/workflows/images.yml"
Task: "T110 docs/runbook.md Pull-request checks section"
```

## Parallel Example: User Story 6

```bash
Task: "T112 apps/storefront/tests/e2e/robots.spec.ts"
Task: "T114 docs/runbook.md deploy, update, backup, move sections"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup.
2. Phase 2: Foundational (blocks the storefront stories).
3. Phase 3: US1, the English homepage.
4. **Stop and validate**: compare report, e2e, axe and LCP; Adel approves the page and copy
   (T068).

### Incremental Delivery

1. Setup + Foundational → the storefront shell builds.
2. US1 → English homepage approved (MVP).
3. US2 → Arabic homepage approved.
4. US3 → Egypt-ready backend (can be built alongside US1/US2).
5. US4 → the whole store from one command.
6. US5 → required checks, screenshot guard and multi-arch images.
7. US6 → staging on Oracle with backups, monitors and the runbook.

Each story adds value without breaking the previous ones; stop at any checkpoint to validate.

---

## Notes

- [P] tasks touch different files and have no unfinished dependency.
- The [Story] label maps each task to its user story for traceability.
- Approvals (T068, T077, T093, T109) are Adel's; the implementing agent prepares them in the
  pull request and does not decide them.
- Commit after each task or logical group; stop at any checkpoint to validate.
