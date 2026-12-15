# Success criteria checked by hand

Results for the success criteria in `spec.md` that need a person as well as the automated tests.

| Criterion | Check | Result | Date |
|---|---|---|---|
| SC-012 | Adel booked one consultation on his phone, on the running review site (task T137). | Under 2 minutes. In Adel's words, "fast, not laggy"; no exact time was noted. The steps and required answers (at most 4 and 3) are checked by `apps/storefront/e2e/home-part2.spec.ts`. | 12 Dec 2026 |
| SC-013 | Adel approved the whole homepage on desktop and phone, in English and Arabic (task T167). | Approved; see `docs/homepage-design.md`. | 12 Dec 2026 |
| SC-013 | Adel's final review of staging in English and Arabic, on his phone and his 2560 px screen (task T207). | Approved, no open points ("it works fine"). | 15 Dec 2026 |

## What proves each criterion (T201)

Walked on 15 Dec 2026, phase 7. "CI" means every pull request runs it and it must pass to merge
(required checks `ci`, `e2e`, `deploy (amd64)`, `deploy (arm64)`).

| Criterion | Proved by | Where it runs |
|---|---|---|
| SC-001 language by rule, switch in one tap | `src/proxy.test.ts` (saved choice, then browser, then English); `e2e/shell.spec.ts` ("the root address goes to the browser's language, or the saved one", "the language switch opens the same page in the other language and remembers it"); `LanguageSwitch.test.tsx` | CI (`ci`, `e2e`) |
| SC-002 no sideways scroll, header and footer whole at 375, 768, 1440, 2560 | `e2e/responsive.spec.ts`, every page at the four widths of `playwright.config.ts`, both languages | CI (`e2e`) |
| SC-003 main photo under 2.5 s on a phone over 4G, and the largest element | `e2e/lcp.spec.ts` (projects `speed-en`, `speed-ar`, throttled), `src/app/[locale]/page.test.tsx`, `src/app/fonts.test.ts` | CI (`e2e`, its own step) |
| SC-004 no serious or critical axe issue, keyboard reaches everything with visible focus | axe on every page and width (`e2e/fixtures.ts`, `responsive.spec.ts`, `home-part2.spec.ts`); "a keyboard alone reaches every link and button, each with visible focus" (`home-part2.spec.ts`); on staging: T206 | CI (`e2e`); staging after T199 |
| SC-005 admin category and collection changes show within 5 minutes, no code change | `e2e/catalogue.spec.ts` ("a room made in the admin appears on the homepage, in the menu and the footer", cache shortened to 2 s); the 5-minute copy (`CATALOG_CACHE_SECONDS`, 300) in `src/lib/env.test.ts` and the navigation tests | CI (`e2e`, against the built backend since phase 7) |
| SC-006 pages load with the backend stopped | `e2e/catalogue.spec.ts` (saved copy; a storefront started while the backend is down leaves out the category cards and links), `src/app/[locale]/page.fallback.test.tsx`, `src/content/no-categories.test.ts` | CI (`ci`, `e2e`) |
| SC-007 nothing moves with reduced motion | "with reduced motion" in `e2e/home-part1.spec.ts` and `home-part2.spec.ts`; `Header.test.tsx` | CI (`ci`, `e2e`) |
| SC-008 the seed run 3 times gives 1 store, 1 region, 27 governorates, 10 categories, 1 owner | `apps/backend/integration-tests/http/seed.spec.ts`, `seed-idempotent.spec.ts` | CI (`ci`) |
| SC-009 restored backup has the same counts; nothing older than 30 days | `deploy/tests/backup.test.ts` against Postgres and an S3 test server | CI (`deploy`, both machines) |
| SC-010 move to a new server in under 1 hour | `deploy/README.md`, "Moving to another server"; timed rehearsal T200 | on the server, after T199 |
| SC-011 no failing or skipped test merges; coverage at least 99% | required checks on `main` (branch protection); skipped or focused tests are lint errors (`packages/eslint-config`, tested in `scripts/gates.test.ts`); coverage thresholds of 99% (`vitest.shared.ts`, the backend's Jest config); every package at 100% on 15 Dec 2026 | CI (`ci`) |
| SC-012 consultation booked on a phone in under 2 minutes | steps and answers counted in `e2e/home-part2.spec.ts`; Adel's timed run (table above) | CI (`e2e`); by hand, done |
| SC-013 the owner approves the homepage | Adel's approval (table above); final staging review T207 | by hand |
| SC-014 images for both server types after a merge; staging over valid HTTPS | `scripts/images-workflow.test.ts`; `deploy/tests/manifest.test.ts` in `images.yml` after each push; `deploy/tests/post-deploy.test.ts` (`pnpm test:post-deploy`, also run against the test stack by `pnpm test:deploy`) | CI (`ci`, `deploy`); `images.yml` on `main`; staging after T199 |
