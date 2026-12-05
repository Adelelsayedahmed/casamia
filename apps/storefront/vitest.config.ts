import { join } from "node:path";
import react from "@vitejs/plugin-react";
import { mergeConfig } from "vitest/config";
import { defineWorkspaceConfig } from "../../vitest.shared.ts";

// Component tests run in happy-dom with Testing Library (research R5). The price formatter is
// money code: 100% coverage on its own file (constitution V).
const full = { lines: 100, branches: 100, functions: 100, statements: 100 };

// Pages and layouts are server components. In Next they get next-intl's server build and its
// "next-intl/config" link to src/i18n/request.ts (set up by the plugin in next.config.ts); the
// tests use the same real code, not stand-ins.
const src = new URL("./src", import.meta.url).pathname;
const nextIntlDir = new URL("./node_modules/next-intl", import.meta.url).pathname;

export default mergeConfig(
  defineWorkspaceConfig({
    coverageInclude: ["src/**/*.{ts,tsx}"],
    testInclude: ["src/**/*.test.{ts,tsx}"],
  }),
  {
    plugins: [react()],
    resolve: {
      alias: [
        { find: /^@\//, replacement: `${src}/` },
        {
          find: /^next-intl\/server$/,
          replacement: join(nextIntlDir, "dist/esm/development/server.react-server.js"),
        },
        { find: /^next-intl\/config$/, replacement: join(src, "i18n/request.ts") },
        // next/font and next/root-params are compiled away by Next; see their stand-ins in src/test.
        { find: /^next\/root-params$/, replacement: join(src, "test/next-root-params.ts") },
        { find: /^next\/font\/google$/, replacement: join(src, "test/next-font-google.ts") },
      ],
    },
    test: {
      environment: "happy-dom",
      setupFiles: ["./src/test/setup.ts"],
      // next-intl imports "next/server" without a file extension, which Node's own ESM loader
      // cannot resolve; Vite resolves it when it bundles next-intl.
      server: { deps: { inline: ["next-intl"] } },
      coverage: { thresholds: { "src/lib/format/price.ts": full } },
    },
  },
);
