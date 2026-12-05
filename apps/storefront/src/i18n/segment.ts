// The [locale] segment of an address, read by layouts and pages.
import { notFound } from "next/navigation";
import { defaultLocale, isLocale, type Locale } from "./locales";

/**
 * The language of a page from its [locale] segment. Any other value (e.g. /favicon.txt) is not a
 * page: the branded 404, in English (contracts/routes.md).
 */
export function pageLocale(segment: string): Locale {
  if (!isLocale(segment)) notFound();
  return segment;
}

/** The language of the frame around a page: English for an address outside both languages. */
export function frameLocale(segment: string): Locale {
  return isLocale(segment) ? segment : defaultLocale;
}
