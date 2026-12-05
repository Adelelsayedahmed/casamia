import { createConfig } from "@casamia/eslint-config";

// Root-level files only: each workspace lints itself with `pnpm -r run lint`.
export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  ignores: [
    "apps/**",
    "packages/**",
    "scripts/fixtures/**",
    "docs/**",
    "specs/**",
    "design/**",
    ".specify/**",
    ".claude/**",
  ],
});
