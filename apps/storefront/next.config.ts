import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// The monorepo root, so the standalone build includes the workspace packages.
const repoRoot = path.join(__dirname, "..", "..");

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: repoRoot,
  turbopack: { root: repoRoot },
  poweredByHeader: false,
  transpilePackages: ["@casamia/design-tokens"],
  images: {
    // AVIF first, then WebP, at the size each screen needs (FR-005, research.md R6).
    formats: ["image/avif", "image/webp"],
    deviceSizes: [390, 640, 750, 828, 1080, 1200, 1440, 1920, 2048, 2560],
    // 60 for the full-screen photos (lighter, still clean in AVIF), 75 for everything else.
    qualities: [60, 75],
  },
};

export default withNextIntl(nextConfig);
