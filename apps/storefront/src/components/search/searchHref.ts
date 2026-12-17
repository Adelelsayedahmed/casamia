import type { Locale } from "@/i18n/locales";
import { DEFAULT_QUERY, writeQuery } from "@/lib/catalog/listing";
import { localHref, paths } from "@/lib/routes";

/** The results page for these words, in the page's language. */
export const searchHref = (words: string, locale: Locale) =>
  `${localHref(paths.search, locale)}${writeQuery({ ...DEFAULT_QUERY, words })}`;
