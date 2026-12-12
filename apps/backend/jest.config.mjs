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
  coverageThreshold: {
    global: { lines: 99, branches: 99, functions: 99, statements: 99 },
  },
};
