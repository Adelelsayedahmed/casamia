// Jest for every backend test, because Medusa's test runners support only Jest (research R5).
// One run, one coverage report, 99% thresholds; only test files and `*.d.ts` are left out
// (constitution V). Integration tests need Postgres (docker-compose.dev.yml) and DB_* settings.
import { loadEnv } from "@medusajs/framework/utils";

loadEnv("test", process.cwd());

/** @type {Record<string, string[]>} */
const testMatchByType = {
  // The admin widgets' tests are .tsx and run in a browser-like page (jsdom), named in each file.
  unit: ["<rootDir>/src/**/__tests__/**/*.unit.spec.[jt]s?(x)"],
  "integration:modules": ["<rootDir>/src/modules/*/__tests__/**/*.spec.[jt]s"],
  "integration:http": ["<rootDir>/integration-tests/http/*.spec.[jt]s"],
};

/** @type {import("jest").Config} */
export default {
  testEnvironment: "node",
  transform: {
    "^.+\\.[jt]sx?$": [
      "@swc/jest",
      {
        jsc: {
          parser: { syntax: "typescript", tsx: true, decorators: true },
          transform: { react: { runtime: "automatic" } },
        },
      },
    ],
  },
  moduleFileExtensions: ["ts", "tsx", "js", "json"],
  modulePathIgnorePatterns: ["dist/", "<rootDir>/.medusa/"],
  setupFiles: ["./integration-tests/setup.ts"],
  testMatch: testMatchByType[process.env.TEST_TYPE ?? ""] ?? Object.values(testMatchByType).flat(),
  collectCoverageFrom: ["src/**/*.{ts,tsx,js}", "!src/**/__tests__/**", "!src/**/*.d.ts"],
  coverageProvider: "v8",
  coverageReporters: ["text", "json-summary", "html"],
  // Money code is held to 100% (constitution V). A file listed here leaves the global group and is
  // checked on its own. Jest fails a run when a listed path does not exist, so each money file is
  // added by the PR that creates it: `src/modules/custom-size/pricing.ts` (custom sizes) and
  // `src/workflows/custom-size-price/` are still to come (feature 002 tasks.md, T001).
  coverageThreshold: {
    global: { lines: 99, branches: 99, functions: 99, statements: 99 },
    "./src/lib/money.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
    "./src/workflows/percent-off/": { lines: 100, branches: 100, functions: 100, statements: 100 },
  },
};
