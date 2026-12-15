// The branded 404 for every address no page matches (contracts/routes.md): /en/unknown,
// /ar/unknown, /fr/x, /unknown.txt. Next draws it on the server with a 404 status, so crawlers,
// screen readers and visitors without JavaScript get the whole page. (A 404 thrown by a page
// renders [locale]/not-found.tsx, which Next draws in the browser only.)
import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { frameMetadata, localeFrame } from "@/components/layout/frame";
import { Message } from "@/components/layout/Message";
import { defaultLocale, isLocale, type Locale } from "@/i18n/locales";
import "./globals.css";

/**
 * The address's language. next-intl's proxy (src/proxy.ts) names it in this request header for
 * /en/... and /ar/...; an address it does not route (/fr/x, /unknown.txt) has none: English.
 */
async function addressLocale(): Promise<Locale> {
  const named = (await headers()).get("x-next-intl-locale");
  return isLocale(named) ? named : defaultLocale;
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await addressLocale();
  const [t, site] = await Promise.all([
    getTranslations({ locale, namespace: "notFound" }),
    getTranslations({ locale, namespace: "meta" }),
  ]);
  // No layout is around this page, so its title is spelled out as the layout's template would.
  return { ...(await frameMetadata(locale)), title: `${t("title")} · ${site("title")}` };
}

export default async function GlobalNotFound() {
  const locale = await addressLocale();
  const t = await getTranslations({ locale, namespace: "notFound" });
  return localeFrame(locale, <Message title={t("title")} text={t("text")} home={t("home")} />);
}
