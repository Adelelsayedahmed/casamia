// The only way the storefront reads admin-editable content (contracts/content-source.md, FR-039).
// Sections get strings already chosen for the page's language. Categories come from the backend
// instead (src/lib/catalog/navigation.ts).
import { cache } from "react";
import type { Locale } from "@/i18n/locales";
import { saleShowing } from "@/lib/dates";
import { homeContent, siteContent } from "./home";
import {
  homeContentSchema,
  type HomeContent,
  type Image,
  type Link,
  type Localized,
  siteContentSchema,
  type SiteContent,
} from "./schema";

/** A link with its label in the page's language. */
export interface SiteLink {
  label: string;
  href: string;
}

/** Links with their labels in one language. */
export function pickLinks(links: Link[], locale: Locale): SiteLink[] {
  return links.map((link) => ({ label: pick(link.label, locale), href: link.href }));
}

/** The text in one language. */
export function pick(value: Localized, locale: Locale): string {
  return value[locale];
}

/** A photo as the sections get it, its alt text in one language. */
export interface SitePhoto {
  src: string;
  alt: string;
  focus: string | undefined;
}

/** A photo with its alt text in one language. */
export function pickPhoto(image: Image, locale: Locale): SitePhoto {
  return { src: image.src, alt: pick(image.alt, locale), focus: image.focus };
}

/** The hero's first photo, for a shop page with no photo of its own. */
export function heroPhoto(home: HomeContent, locale: Locale): SitePhoto {
  const [first] = home.hero.slides as [HomeContent["hero"]["slides"][number]]; // at least one
  return pickPhoto(first.image, locale);
}

/** The sale while it shows (FR-029): null without one, or once its end date has passed in Egypt. */
export function currentSale(home: HomeContent, now: Date): HomeContent["sale"] {
  return home.sale !== null && saleShowing(home.sale.endDate, now) ? home.sale : null;
}

/** The site's content at this moment: the top bar's sale line goes once the sale has ended. */
export function currentSiteContent(site: SiteContent, home: HomeContent, now: Date): SiteContent {
  const ended = home.sale !== null && currentSale(home, now) === null;
  return ended ? { ...site, topBar: { ...site.topBar, saleLine: null } } : site;
}

// Each is read once per visit, however many parts of the page ask (React's cache lasts one
// request): the frame and the homepage both need the content.
const readSiteContent = cache(() => siteContentSchema.parse(siteContent));
const readHomeContent = cache(() => homeContentSchema.parse(homeContent));

export const contentSource = {
  getSiteContent(): Promise<SiteContent> {
    return Promise.resolve(readSiteContent());
  },
  getHomeContent(): Promise<HomeContent> {
    return Promise.resolve(readHomeContent());
  },
};
