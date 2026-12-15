// The checks of a published deploy (`pnpm test:post-deploy`, quickstart Phase 7): the staging
// address (STAGING_URL, tests/post-deploy.test.ts) and the images on GHCR (IMAGE_TAG,
// tests/manifest.test.ts). Nothing is started here: they check what is already running.
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Paths below are from this folder, wherever the command runs.
  root: import.meta.dirname,
  test: {
    include: ["tests/post-deploy.test.ts", "tests/manifest.test.ts"],
    testTimeout: 60_000,
  },
});
