// Search-engine links of a page (FR-016): its own address in this language, and the same page in
// each language (hreflang), English being the default.
import type { Metadata } from "next";
import { type Locale, locales } from "@/i18n/locales";

/** `path` is the page's path without the language, "/" for the homepage. */
export function alternates(path: string, locale: Locale): NonNullable<Metadata["alternates"]> {
  const at = (l: Locale) => `/${l}${path === "/" ? "" : path}`;
  return {
    canonical: at(locale),
    languages: { ...Object.fromEntries(locales.map((l) => [l, at(l)])), "x-default": at("en") },
  };
}
