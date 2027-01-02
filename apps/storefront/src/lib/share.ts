// What every public page says of itself to search engines and to whoever shares its link (feature
// 006, US5, contracts/search.md, FR-021, FR-022): its title, a line, and a photo that WhatsApp,
// Facebook and the others show. A page without a photo of its own shows the homepage's first.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { contentSource, heroPhoto } from "@/content/source";
import { type Locale, locales } from "@/i18n/locales";
import { alternates } from "./seo";

/** About as much of a page as search engines show under its name. */
const DESCRIPTION = 155;

/** The text's first words, whole, with "…" when there are more. */
export function firstWords(text: string, most = DESCRIPTION): string {
  if (text.length <= most) return text;
  const end = text.lastIndexOf(" ", most - 1);
  // One word that is longer by itself, such as an address, is cut where it must be.
  return `${text.slice(0, end > 0 ? end : most - 1)}…`;
}

/**
 * A photo as a shared link shows it: 1200 px wide, by the site's own image service, which answers a
 * JPEG to a reader that asks for nothing newer. WhatsApp leaves out a large file, which a photo kept as
 * PNG can be: it stays one.
 */
export const previewPhoto = (src: string): string =>
  `/_next/image?url=${encodeURIComponent(src)}&w=1200&q=75`;

/** Facebook's names of the two languages; it has one Arabic. */
const OPEN_GRAPH = { en: "en_US", ar: "ar_AR" } as const satisfies Record<Locale, string>;

export interface SharedPage {
  /** The page's path without the language, "/" for the homepage. */
  path: string;
  /** None for the homepage, which has the site's own name. */
  title?: string;
  /** None for the site's own line. */
  description?: string;
  /** The page's photo, or null for the homepage's first. */
  photo?: { src: string; alt: string } | null;
}

/** A public page's metadata. */
export async function pageMetadata(
  locale: Locale,
  { path, title, description, photo = null }: SharedPage,
): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "meta" });
  const shown = photo ?? heroPhoto(await contentSource.getHomeContent(), locale);
  const line = firstWords((description ?? t("description")).replace(/\s+/g, " ").trim());
  const links = alternates(path, locale);
  const words = { title: title ?? t("title"), description: line };
  const images = [{ url: previewPhoto(shown.src), alt: shown.alt }];
  return {
    ...(title === undefined ? {} : { title }),
    description: line,
    alternates: links,
    openGraph: {
      ...words,
      type: "website",
      siteName: t("title"),
      url: links.canonical as string,
      locale: OPEN_GRAPH[locale],
      alternateLocale: locales.filter((one) => one !== locale).map((one) => OPEN_GRAPH[one]),
      images,
    },
    twitter: { card: "summary_large_image", ...words, images },
  };
}
