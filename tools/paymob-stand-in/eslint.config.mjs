import { createConfig } from "@casamia/eslint-config";

export default [
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    // Node's test runner returns a promise from each test it registers; the runner awaits them
    // itself (typescript-eslint's documented setting for node:test).
    files: ["src/__tests__/**"],
    rules: {
      "@typescript-eslint/no-floating-promises": [
        "error",
        {
          allowForKnownSafeCalls: [
            {
              from: "package",
              package: "node:test",
              name: ["describe", "it", "before", "after", "beforeEach", "afterEach"],
            },
          ],
        },
      ],
    },
  },
];
