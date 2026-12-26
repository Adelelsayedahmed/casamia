// The only way the storefront reads admin-editable content (contracts/content-source.md, FR-039).
// Sections get strings already chosen for the page's language. The owner changes it in the back
// office (feature 005, FR-028 to FR-032); it is read with the same saved copy as the catalogue.
// Categories have a reader of their own (src/lib/catalog/navigation.ts).
import {
  type HomeContent,
  homeContent,
  type Image,
  type Link,
  type Localized,
  type SavedContent,
  savedContentSchema,
  type SiteContent,
  siteContent,
} from "@casamia/site-content";
import Medusa from "@medusajs/js-sdk";
import { cache } from "react";
import type { Locale } from "@/i18n/locales";
import type { CatalogSettings } from "@/lib/catalog/navigation";
import { timed } from "@/lib/catalog/pages";
import { createSavedCopy } from "@/lib/catalog/saved-copy";
import { saleShowing } from "@/lib/dates";
import { readEnv } from "@/lib/env";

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

/**
 * What the site shows when it starts while the backend is down: the words and photos it began with,
 * without the sale, so one that ended long ago never comes back (research R8).
 */
const withoutBackend: SavedContent = {
  site: { ...siteContent, topBar: { ...siteContent.topBar, saleLine: null } },
  home: { ...homeContent, sale: null },
};

export function createContentReader(settings: CatalogSettings) {
  const sdk = new Medusa({
    baseUrl: settings.medusaBackendUrl,
    publishableKey: settings.medusaPublishableKey,
  });
  // One copy: every text comes in both languages.
  const copy = createSavedCopy<SavedContent, "all">({
    none: withoutBackend,
    freshSeconds: settings.catalogCacheSeconds,
    failure:
      "The homepage's content could not be read from the backend: the last good copy is served, " +
      "or the words the site started with, without the sale, until it answers.",
    read: async () =>
      savedContentSchema.parse(
        await timed((signal) => sdk.client.fetch<unknown>("/store/site-content", { signal })),
      ),
  });
  return { getContent: () => copy.get("all") };
}

let shared: ReturnType<typeof createContentReader> | undefined;

// Asked once per visit, however many parts of the page need it (React's cache lasts one request),
// so the frame and the page always show the same copy.
const readContent = cache(() => {
  shared ??= createContentReader(readEnv(process.env));
  return shared.getContent();
});

export const contentSource = {
  async getSiteContent(): Promise<SiteContent> {
    return (await readContent()).site;
  },
  /** The reviews are the placeholders shown until the team picks some (lib/catalog/reviews.ts). */
  async getHomeContent(): Promise<HomeContent> {
    return { ...(await readContent()).home, reviews: homeContent.reviews };
  },
};
