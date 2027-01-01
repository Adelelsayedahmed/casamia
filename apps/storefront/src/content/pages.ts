// The shop's help and policy pages and the seller's details, as the owner last saved them (feature
// 006, contracts/pages.md "Store API"), read with the same saved copy as the rest of the content
// (source.ts). When the site starts while the backend is down, they are the words they started with.
import {
  type PagePart,
  pageParts,
  pagePaths,
  PAGES_WRITTEN,
  pagesStart,
  sellerStart,
  type SitePage,
  type SitePages,
  sitePagesSchema,
} from "@casamia/site-content";
import Medusa from "@medusajs/js-sdk";
import { cache } from "react";
import type { CatalogSettings } from "@/lib/catalog/navigation";
import { timed } from "@/lib/catalog/pages";
import { createSavedCopy } from "@/lib/catalog/saved-copy";
import { readEnv } from "@/lib/env";

const withoutBackend: SitePages = {
  seller: sellerStart,
  pages: Object.fromEntries(
    pageParts.map((part): [PagePart, SitePage] => [
      part,
      { ...pagesStart[part], version: 0, day: PAGES_WRITTEN },
    ]),
  ) as SitePages["pages"],
};

export function createPagesReader(settings: CatalogSettings) {
  const sdk = new Medusa({
    baseUrl: settings.medusaBackendUrl,
    publishableKey: settings.medusaPublishableKey,
  });
  // One copy: every text comes in both languages.
  const copy = createSavedCopy<SitePages, "all">({
    none: withoutBackend,
    freshSeconds: settings.catalogCacheSeconds,
    failure:
      "The help and policy pages could not be read from the backend: the last good copy is served, " +
      "or the words they started with, until it answers.",
    read: async () =>
      sitePagesSchema.parse(
        await timed((signal) => sdk.client.fetch<unknown>("/store/site-pages", { signal })),
      ),
  });
  return { getPages: () => copy.get("all") };
}

let shared: ReturnType<typeof createPagesReader> | undefined;

/** The pages and the seller, asked for once per visit. */
export const readPages = cache((): Promise<SitePages> => {
  shared ??= createPagesReader(readEnv(process.env));
  return shared.getPages();
});

/** The page at this address ("/help/returns"), or undefined. */
export const pageAt = (path: string): PagePart | undefined =>
  pageParts.find((part) => pagePaths[part] === path);
