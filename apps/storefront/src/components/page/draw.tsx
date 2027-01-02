// What the help pages, Privacy and Terms share (feature 006): a page's words read from the saved
// copy, with what it shows besides them, and its line for search engines.
import { type PagePart, pageParts, pagePaths, plainText } from "@casamia/site-content";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { readListedFees, readPages } from "@/content/pages";
import { contentSource, pick } from "@/content/source";
import type { Locale } from "@/i18n/locales";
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
  const page = (await readPages())?.pages[part];
  // Its error page has the site's own title.
  if (page === undefined) return {};
  const { title, parts } = page;
  const [first] = parts as [(typeof parts)[number]]; // at least one
  return {
    title: pick(title, locale),
    description: firstWords(plainText(pick(first.text, locale))),
    alternates: alternates(pagePaths[part], locale),
  };
}

export async function drawInfoPage(locale: Locale, part: PagePart): Promise<ReactElement> {
  const [read, { contact }, fees] = await Promise.all([
    readPages(),
    contentSource.getSiteContent(),
    part === "page_delivery" ? readListedFees() : undefined,
  ]);
  const page = read?.pages[part];
  // The site's error page, with "Try again" (app/[locale]/error.tsx).
  if (read === null || page === undefined)
    throw new Error(`The backend has not given ${part} yet.`);
  const { pages, seller } = read;
  return (
    <InfoPage
      page={page}
      links={pageParts.flatMap((one) => {
        const title = pages[one]?.title;
        return title === undefined ? [] : { label: pick(title, locale), href: pagePaths[one] };
      })}
      current={pagePaths[part]}
      seller={seller}
      whatsApp={contact.whatsapp}
      fees={fees}
      showSeller={part === "page_terms" || part === "page_privacy"}
      cookieChoices={part === "page_privacy"}
    />
  );
}
