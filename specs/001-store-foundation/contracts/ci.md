# Contract: Pull-Request Checks, Images and the Design Guard

## Required checks on every pull request (branch protection on `main`)

| Check name | What it runs | Fails when |
|---|---|---|
| `checks` | frozen install, lint, type check, unit tests, production build of both apps | any step fails |
| `backend-integration` | Egypt setup run twice against Postgres 16 and Redis 7 | records missing, duplicated, or a changed password reset |
| `e2e` | Playwright: screenshot comparison, accessibility, behaviour | any visible difference, any serious/critical axe issue, any behaviour failure |
| `lighthouse` | 3 mobile runs of `/en` and `/ar` | median LCP above 2.5 s |
| `docker-build` | amd64 build of the three images, no push | a Dockerfile breaks |

Target: all checks finish in under 15 minutes (SC-009).

## Images (on every push to `main`)

| Image | Platforms | Tags |
|---|---|---|
| `ghcr.io/<owner>/casamia-storefront` | `linux/amd64`, `linux/arm64` | `sha-<short commit>`, `main` |
| `ghcr.io/<owner>/casamia-backend` | same | same |
| `ghcr.io/<owner>/casamia-backup` | same | same |

The arm64 half builds on a native arm64 runner when the repository variable `ARM_RUNNER` is set,
otherwise under emulation. Target: published in under 30 minutes (SC-010).

## Design guard (FR-037)

- References: `apps/storefront/tests/e2e/__screenshots__/home-{en,ar}-{390,1440,2560}.png`.
- Captured in the pinned Playwright container, reduced motion on, animations off, after fonts and
  images load (each slideshow on its first photo).
- Tolerance: per-pixel colour threshold 0.2, at most 0.01% of pixels different.
- New references: run the `update-screenshots` workflow on the pull request's branch. It commits
  the new PNGs; Adel reviews the image diff on GitHub, and merging the pull request is the
  approval.
- First approval: `pnpm --filter storefront compare:mockup` writes a side-by-side report of the
  mockup and the homepage at 390, 1440 and 2560 px to `apps/storefront/test-results/mockup/`.
