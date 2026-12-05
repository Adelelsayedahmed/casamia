// Jest for every backend test, because Medusa's test runners support only Jest (research R5).
// One coverage report, 99% thresholds; only test files and `*.d.ts` are left out (constitution V).
/** @type {import("jest").Config} */
module.exports = {
  testEnvironment: "node",
  transform: {
    "^.+\\.[jt]s$": ["@swc/jest", { jsc: { parser: { syntax: "typescript", decorators: true } } }],
  },
  moduleFileExtensions: ["ts", "js", "json"],
  testMatch: ["<rootDir>/src/**/__tests__/**/*.unit.spec.[jt]s"],
  collectCoverageFrom: ["src/**/*.[jt]s", "!src/**/__tests__/**", "!src/**/*.d.ts"],
  coverageProvider: "v8",
  coverageReporters: ["text", "json-summary", "html"],
  coverageThreshold: {
    global: { lines: 99, branches: 99, functions: 99, statements: 99 },
  },
};
