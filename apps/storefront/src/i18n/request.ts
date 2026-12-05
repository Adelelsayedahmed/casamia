// next-intl's per-request config (research R6): the page's language and its messages. The
// language is the one asked for (getTranslations({ locale })), else the [locale] segment
// (next/root-params); anything else is English.
import { locale as segmentLocale } from "next/root-params";
import { getRequestConfig } from "next-intl/server";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { defaultLocale, isLocale } from "./locales";

const messages = { en, ar };

export async function requestConfig(asked: string | undefined, segment: () => Promise<string>) {
  const requested = asked ?? (await segment());
  const locale = isLocale(requested) ? requested : defaultLocale;
  return { locale, messages: messages[locale] };
}

export default getRequestConfig(({ locale }) => requestConfig(locale, segmentLocale));
