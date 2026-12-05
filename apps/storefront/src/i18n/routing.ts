import { defineRouting } from "next-intl/routing";

// research.md R3: both languages under their own prefix; the root follows the browser's
// language on every visit, and no choice is remembered (no locale cookie, clarification Q2).
export const routing = defineRouting({
  locales: ["en", "ar"],
  defaultLocale: "en",
  localePrefix: "always",
  localeDetection: true,
  localeCookie: false,
});

export type Locale = (typeof routing.locales)[number];
