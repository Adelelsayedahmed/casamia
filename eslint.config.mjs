// Flat ESLint config for the whole monorepo (research.md R19).
import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import jsxA11y from "eslint-plugin-jsx-a11y";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/.medusa/**",
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/test-results/**",
      "**/playwright-report/**",
      "**/.lighthouseci/**",
      "**/next-env.d.ts",
      "design/**",
      "specs/**",
      ".specify/**",
      ".claude/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Tests may assert that a value exists.
    files: ["**/tests/**", "**/integration-tests/**", "**/*.spec.ts", "**/*.test.ts"],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },
  {
    files: ["**/*.js", "**/*.cjs"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    files: ["apps/storefront/**/*.{ts,tsx}"],
    plugins: { "@next/next": nextPlugin, "jsx-a11y": jsxA11y },
    languageOptions: {
      globals: { ...globals.browser },
    },
    settings: { next: { rootDir: "apps/storefront" } },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
      ...jsxA11y.flatConfigs.strict.rules,
      // App Router only: there is no pages/ directory.
      "@next/next/no-html-link-for-pages": "off",
    },
  },
);
