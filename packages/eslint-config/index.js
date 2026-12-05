// Shared ESLint flat config for every Casamia workspace.
// A skipped or focused test is a lint error, so it cannot merge (FR-003).
import js from "@eslint/js";
import vitest from "@vitest/eslint-plugin";
import prettier from "eslint-config-prettier";
import jest from "eslint-plugin-jest";
import globals from "globals";
import tseslint from "typescript-eslint";

/** Globs for test files in every workspace (Vitest `*.test.*`, Jest `*.spec.*`). */
export const testFiles = ["**/*.{test,spec}.{ts,tsx,js,mjs}"];

/**
 * Rules that stop a test from being skipped or focused.
 * @type {import("eslint").Linter.RulesRecord}
 */
export const testRules = {
  "vitest/no-disabled-tests": "error",
  "vitest/no-focused-tests": "error",
  "jest/no-disabled-tests": "error",
  "jest/no-focused-tests": "error",
};

/**
 * Build the flat config for one workspace.
 * @param {{ tsconfigRootDir: string, ignores?: string[] }} options
 *   `tsconfigRootDir`: the folder holding the workspace's tsconfig.json.
 *   `ignores`: extra paths to leave out, on top of build output and coverage.
 * @returns {import("eslint").Linter.Config[]}
 */
export function createConfig({ tsconfigRootDir, ignores = [] }) {
  return [
    {
      ignores: [
        "**/node_modules/**",
        "**/dist/**",
        "**/build/**",
        "**/coverage/**",
        "**/.next/**",
        "**/.medusa/**",
        ...ignores,
      ],
    },
    {
      // Rules may not be switched off from inside a file; unused or ignored
      // directives are reported, and lint runs with --max-warnings 0.
      linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: "error" },
    },
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
        globals: { ...globals.node },
      },
    },
    {
      files: testFiles,
      plugins: { vitest, jest },
      settings: { jest: { version: 30 } },
      rules: testRules,
    },
    prettier,
  ];
}
