// Jest for every backend test, because Medusa's test runners support only Jest (research R5).
// Coverage: 99% overall and money code at 100% (coverage-thresholds.mjs); only test files and
// `*.d.ts` are left out (constitution V). CI runs the tests in parts and joins their coverage.
// Integration tests need Postgres (docker-compose.dev.yml) and DB_* settings.
import { loadEnv } from "@medusajs/framework/utils";
import { coverageThreshold } from "./coverage-thresholds.mjs";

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
  // The shared phone checks and site content from their source, as the storefront reads them; the
  // running backend loads their build (packages/phone/package.json).
  moduleNameMapper: {
    "^@casamia/(phone|site-content)$": "<rootDir>/../../packages/$1/src/index.ts",
  },
  modulePathIgnorePatterns: ["dist/", "<rootDir>/.medusa/"],
  setupFiles: ["./integration-tests/setup.ts"],
  testMatch: testMatchByType[process.env.TEST_TYPE ?? ""] ?? Object.values(testMatchByType).flat(),
  collectCoverageFrom: ["src/**/*.{ts,tsx,js}", "!src/**/__tests__/**", "!src/**/*.d.ts"],
  coverageProvider: "v8",
  coverageReporters: ["text", "json-summary", "html"],
  coverageThreshold,
};
