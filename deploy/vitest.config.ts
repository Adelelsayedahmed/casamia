// The deploy tests (`pnpm test:deploy`, quickstart Phase 6): they start the whole store with
// Docker (tests/global-setup.ts) and check the images, the compose file, Caddy and the backups.
// They test containers and shell scripts, which coverage cannot measure, so they run without it;
// `pnpm test` leaves them out.
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Paths below are from this folder, wherever the command runs.
  root: import.meta.dirname,
  test: {
    include: ["tests/*.test.ts"],
    // The published images exist only after a merge (images.yml, vitest.post-deploy.config.ts).
    exclude: ["tests/manifest.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    // One stack for all: the files run one after the other.
    fileParallelism: false,
    testTimeout: 300_000,
    hookTimeout: 1_200_000,
  },
});
