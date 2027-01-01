import nextPlugin from "@next/eslint-plugin-next";
import { createConfig } from "@casamia/eslint-config";

// The shared rules (with the left/right styling ban, research R8) and Next's Core Web Vitals rules.
export default [
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  { ignores: [".next/**", "next-env.d.ts", "playwright-report/**", "test-results/**"] },
  nextPlugin.configs["core-web-vitals"],
  // Google's script takes only the `arguments` of a call, not a list of them (feature 006).
  { files: ["src/lib/measure/google.ts"], rules: { "prefer-rest-params": "off" } },
];
