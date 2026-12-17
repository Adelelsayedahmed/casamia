// The fabric library (data-model.md D9, contracts/store-api.md "Fabrics"): each fabric's photo and
// name in one language, for the fabric picker on product pages. Read with the same saved-copy rule
// as the categories; without any copy the fabrics show their names on plain swatches.
import Medusa from "@medusajs/js-sdk";
import { cache } from "react";
import type { Locale } from "@/i18n/locales";
import { readEnv } from "@/lib/env";
import { type CatalogSettings, medusaLocales } from "./navigation";
import { timed } from "./pages";
import { createSavedCopy } from "./saved-copy";
import { type StoreFabric, storeFabricsSchema } from "./schema";

export type Fabric = StoreFabric;

export function createFabricReader(settings: CatalogSettings) {
  const sdk = new Medusa({
    baseUrl: settings.medusaBackendUrl,
    publishableKey: settings.medusaPublishableKey,
  });
  const copy = createSavedCopy<Fabric[]>({
    none: [],
    freshSeconds: settings.catalogCacheSeconds,
    failure:
      "The fabrics could not be read from the backend: the last good copy is served, or the " +
      "fabric swatches show their names without photos until it answers.",
    read: async (locale) => {
      const answer = await timed((signal) =>
        sdk.client.fetch<unknown>("/store/fabrics", {
          headers: { "x-medusa-locale": medusaLocales[locale] },
          signal,
        }),
      );
      return storeFabricsSchema.parse(answer).fabrics;
    },
  });
  return { getFabrics: copy.get };
}

let shared: ReturnType<typeof createFabricReader> | undefined;

/** The fabrics in one language, read once per visit and kept for the whole server. */
export const getFabrics = cache((locale: Locale): Promise<Fabric[]> => {
  shared ??= createFabricReader(readEnv(process.env));
  return shared.getFabrics(locale);
});
