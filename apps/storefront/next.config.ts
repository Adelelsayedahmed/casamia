import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { securityHeaders } from "./src/headers";
import { photoImages } from "./src/lib/photos";

// next-intl reads its request config (messages per locale) from src/i18n/request.ts (research R6).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // A self-contained server bundle for the production Docker image (phase 6).
  output: "standalone",
  // The design tokens package ships TypeScript source.
  transpilePackages: ["@casamia/design-tokens"],
  // The owner's category photos, from the backend's photo storage (PHOTO_URL).
  images: photoImages(process.env.PHOTO_URL),
  // contracts/routes.md, "Every response".
  headers: () => Promise.resolve([{ source: "/:path*", headers: securityHeaders }]),
};

export default withNextIntl(nextConfig);
