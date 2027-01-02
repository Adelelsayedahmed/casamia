import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { responseHeaders } from "./src/headers";
import { photoImages, QUALITIES } from "./src/lib/photos";

// next-intl reads its request config (messages per locale) from src/i18n/request.ts (research R6).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // A self-contained server bundle for the production Docker image (phase 6).
  output: "standalone",
  // The design tokens, phone and site content packages ship TypeScript source.
  transpilePackages: ["@casamia/design-tokens", "@casamia/phone", "@casamia/site-content"],
  // The owner's category photos, from the backend's photo storage (PHOTO_URL).
  images: { ...photoImages(process.env.PHOTO_URL), qualities: QUALITIES },
  // The 404 for addresses no page matches is drawn on the server (app/global-not-found.tsx):
  // Next's way for a site whose every page sits under a language segment ([locale]).
  experimental: { globalNotFound: true },
  // A one-segment address the proxy leaves alone (/unknown.txt, /api) would reach the [locale]
  // pages as a language. Served as /en/unknown.txt, which no page matches, it gets the English 404.
  // Real files (public/, the icons) are served before this rule is tried.
  rewrites: () =>
    Promise.resolve({
      beforeFiles: [],
      afterFiles: [{ source: "/:first((?!(?:en|ar)$)[^/]+)", destination: "/en/:first" }],
      fallback: [],
    }),
  // contracts/routes.md, "Every response", and the pages for one shopper (feature 003, FR-045).
  headers: () => Promise.resolve(responseHeaders),
};

export default withNextIntl(nextConfig);
