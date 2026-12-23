// The backend's coverage limits (constitution V): 99% overall, and money code held to 100%. A file
// or folder listed here leaves the overall group and is checked on its own. Jest checks them on a
// whole run (jest.config.mjs); on CI the tests run in parts, and scripts/backend-coverage.mjs
// checks them on the parts' coverage joined.

/** @typedef {{ lines: number, branches: number, functions: number, statements: number }} Limits */

/** @type {{ global: Limits, [path: string]: Limits }} */
export const coverageThreshold = {
  global: { lines: 99, branches: 99, functions: 99, statements: 99 },
  "./src/lib/money.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/bag-money.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  // What is left to pay on the order's page (toPay) and to collect on the panel (toCollect).
  "./src/lib/order-view.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/lib/casamia-panel.ts": { lines: 100, branches: 100, functions: 100, statements: 100 },
  "./src/modules/custom-size/pricing.ts": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  "./src/modules/custom-size/standard-sizes.ts": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  "./src/workflows/custom-size-price/": {
    lines: 100,
    branches: 100,
    functions: 100,
    statements: 100,
  },
  "./src/workflows/percent-off/": { lines: 100, branches: 100, functions: 100, statements: 100 },
};
