import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// next-intl reads its request config (messages per locale) from src/i18n/request.ts (research R6).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // A self-contained server bundle for the production Docker image (phase 6).
  output: "standalone",
  // The design tokens package ships TypeScript source.
  transpilePackages: ["@casamia/design-tokens"],
};

export default withNextIntl(nextConfig);
