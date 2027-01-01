// What the help pages, Privacy and Terms share (feature 006): a page's words read from the saved
// copy, with what it shows besides them, and its line for search engines.
import { type PagePart, pageParts, pagePaths, plainText } from "@casamia/site-content";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { readPages } from "@/content/pages";
import { contentSource, pick } from "@/content/source";
import type { Locale } from "@/i18n/locales";
import { readFees } from "@/lib/checkout/backend";
import { alternates } from "@/lib/seo";
import { InfoPage } from "./InfoPage";

/** About as much of a page as search engines show under its name. */
const DESCRIPTION = 155;

/** The text's first words, whole, with "…" when there are more. */
export function firstWords(text: string, most = DESCRIPTION): string {
  if (text.length <= most) return text;
  return `${text.slice(0, text.lastIndexOf(" ", most - 1))}…`;
}

export async function infoMetadata(locale: Locale, part: PagePart): Promise<Metadata> {
  const { title, parts } = (await readPages()).pages[part];
  const [first] = parts as [(typeof parts)[number]]; // at least one
  return {
    title: pick(title, locale),
    description: firstWords(plainText(pick(first.text, locale))),
    alternates: alternates(pagePaths[part], locale),
  };
}

export async function drawInfoPage(locale: Locale, part: PagePart): Promise<ReactElement> {
  const [{ pages, seller }, { contact }, fees] = await Promise.all([
    readPages(),
    contentSource.getSiteContent(),
    part === "page_delivery" ? readFees() : undefined,
  ]);
  return (
    <InfoPage
      page={pages[part]}
      links={pageParts.map((one) => ({
        label: pick(pages[one].title, locale),
        href: pagePaths[one],
      }))}
      current={pagePaths[part]}
      seller={seller}
      whatsApp={contact.whatsapp}
      fees={fees}
      showSeller={part === "page_terms" || part === "page_privacy"}
    />
  );
}
