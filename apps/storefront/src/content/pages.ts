// The shop's help and policy pages and the seller's details, as the owner last saved them (feature
// 006, contracts/pages.md "Store API"), read with the same saved copy as the rest of the content
// (source.ts). A site that started while the backend is down has none of them: a policy is never
// shown in words the owner may have changed since.
import {
  type PagePart,
  pageParts,
  pagePaths,
  type ReadPages,
  sitePagesSchema,
} from "@casamia/site-content";

import Medusa from "@medusajs/js-sdk";
import { cache } from "react";
import type { CatalogSettings } from "@/lib/catalog/navigation";
import { timed } from "@/lib/catalog/pages";
import { createSavedCopy } from "@/lib/catalog/saved-copy";
import { readFees } from "@/lib/checkout/backend";
import type { GovernorateFee } from "@/lib/checkout/schema";
import { readEnv } from "@/lib/env";

export function createPagesReader(settings: CatalogSettings) {
  const sdk = new Medusa({
    baseUrl: settings.medusaBackendUrl,
    publishableKey: settings.medusaPublishableKey,
  });
  // One copy of each: every text and name comes in both languages.
  const pages = createSavedCopy<ReadPages | null, "all">({
    none: null,
    freshSeconds: settings.catalogCacheSeconds,
    failure:
      "The help and policy pages could not be read from the backend: the last good copy is served, " +
      "or the site's error page when there is none, until it answers.",
    read: async () =>
      sitePagesSchema.parse(
        await timed((signal) => sdk.client.fetch<unknown>("/store/site-pages", { signal })),
      ),
  });
  const fees = createSavedCopy<GovernorateFee[] | null, "all">({
    none: null,
    freshSeconds: settings.catalogCacheSeconds,
    failure:
      "The delivery fees could not be read from the backend: the delivery page shows the last ones, " +
      "or says that checkout shows them, until it answers.",
    read: async () => {
      const read = await readFees();
      if (read === null) throw new Error("No delivery fees in the backend's answer.");
      return read;
    },
  });
  return { getPages: () => pages.get("all"), getFees: () => fees.get("all") };
}

let shared: ReturnType<typeof createPagesReader> | undefined;
const reader = () => (shared ??= createPagesReader(readEnv(process.env)));

/** The pages and the seller, asked for once per visit; null before the backend has ever answered. */
export const readPages = cache((): Promise<ReadPages | null> => reader().getPages());

/** The fees as the delivery page lists them. Checkout reads its own, as they are at that moment. */
export const readListedFees = (): Promise<GovernorateFee[] | null> => reader().getFees();

/** The page at this address ("/help/returns"), or undefined. */
export const pageAt = (path: string): PagePart | undefined =>
  pageParts.find((part) => pagePaths[part] === path);
