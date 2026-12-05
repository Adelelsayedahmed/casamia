// Coverage settings shared by every Vitest workspace (constitution V, research R5).
// Thresholds: 99% for lines, branches, functions and statements. The only files left out are the
// ones the constitution approves: test files and type-only `*.d.ts` files. Framework config files
// and generated output never match a workspace's `include` globs, so they need no exclusion.
import { defineConfig, type ViteUserConfig } from "vitest/config";

export const coverageThreshold = 99;

export const coverageExclude = ["**/*.{test,spec}.{ts,tsx,js,mjs}", "**/*.d.ts"];

export interface WorkspaceTestOptions {
  /** Source files that count for coverage, e.g. `["src/**\/*.ts"]`. */
  coverageInclude: string[];
  /** Test files to run; defaults to `*.test.*` next to the sources. */
  testInclude?: string[];
}

export function defineWorkspaceConfig({
  coverageInclude,
  testInclude = ["**/*.test.{ts,tsx,js,mjs}"],
}: WorkspaceTestOptions): ViteUserConfig {
  return defineConfig({
    test: {
      include: testInclude,
      exclude: ["**/node_modules/**", "**/dist/**", "**/fixtures/**"],
      coverage: {
        provider: "v8",
        include: coverageInclude,
        exclude: coverageExclude,
        reporter: ["text", "json-summary", "html"],
        thresholds: {
          lines: coverageThreshold,
          branches: coverageThreshold,
          functions: coverageThreshold,
          statements: coverageThreshold,
        },
      },
    },
  });
}
