// Language routing (research R6, contracts/routes.md): every page lives under /en or /ar. A
// visitor's language is their saved choice (cookie), then their browser's, then English.
import { defineRouting } from "next-intl/routing";
import { defaultLocale, locales } from "./locales";

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "always",
  localeDetection: true,
  // The choice is remembered for a year (FR-016).
  localeCookie: { name: "NEXT_LOCALE", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/" },
  // Each page names its languages itself (lib/seo.ts: x-default is /en, contracts/routes.md);
  // next-intl's own Link header would add a second, different x-default (/).
  alternateLinks: false,
});
