// The looks of "Shop the look" (data-model.md D14, contracts/store-api.md "Looks", FR-042): room
// photos with a pin on each place a product stands. Read with the same saved-copy rule as the
// catalogue and joined with it: the pins of a product the shop does not show are dropped, and a look
// with none left is not shown. The reader is server-side only.
import Medusa from "@medusajs/js-sdk";
import { cache } from "react";
import type { Locale } from "@/i18n/locales";
import { readEnv } from "@/lib/env";
import { type CatalogSettings, medusaLocales } from "./navigation";
import { timed } from "./pages";
import { createSavedCopy } from "./saved-copy";
import { type StoreLook, storeLooksSchema } from "./schema";
import { type CatalogueProduct, getCatalogue } from "./snapshot";

/** A place on the photo as it is shown (16:9): thousandths from its left and top. */
export interface Place {
  x: number;
  y: number;
}

export interface Look {
  id: string;
  name: string;
  photo: { url: string; alt: string };
  /** Each product once, with every place it stands at, in the order the owner pinned them. */
  pieces: { product: CatalogueProduct; places: Place[] }[];
}

/** The looks the shop can show, in the owner's order. */
export function looksOf(looks: StoreLook[], catalogue: CatalogueProduct[]): Look[] {
  const products = new Map(catalogue.map((product) => [product.id, product]));
  return looks
    .map(({ id, name, photoUrl, photoAlt, pins }) => {
      const pieces = new Map<string, Look["pieces"][number]>();
      for (const { x, y, productId } of pins) {
        const product = products.get(productId);
        if (product === undefined) continue;
        const piece = pieces.get(productId) ?? { product, places: [] };
        piece.places.push({ x, y });
        pieces.set(productId, piece);
      }
      return { id, name, photo: { url: photoUrl, alt: photoAlt }, pieces: [...pieces.values()] };
    })
    .filter((look) => look.pieces.length > 0);
}

/** The looks a product is in. */
export const looksWith = (looks: Look[], productId: string) =>
  looks.filter((look) => look.pieces.some(({ product }) => product.id === productId));

/**
 * A pin's card in thousandths of the photo on a computer 1440 px wide: how far it reaches from its
 * pin, and how high it is. On the narrowest computer window (1001 px) it reaches further.
 */
const CARD = { reach: 200, height: 360, narrowReach: 290 };

/**
 * Which side of a pin its card opens on: one where it fits on the photo, then the one that hides
 * fewer of the other pins, then the right. The photo is never mirrored, so the side is a real one.
 */
export function cardSide(pin: Place, others: Place[]): "left" | "right" {
  const { reach, height, narrowReach } = CARD;
  if (pin.x < narrowReach) return "right";
  if (pin.x > 1000 - narrowReach) return "left";
  const top = Math.min(Math.max(pin.y - height / 2, 0), 1000 - height);
  const hidden = (from: number, to: number) =>
    others.filter(({ x, y }) => x > from && x < to && y > top && y < top + height).length;
  return hidden(pin.x, pin.x + reach) > hidden(pin.x - reach, pin.x) ? "left" : "right";
}

/**
 * Where a pin's card opens on computers, as CSS: beside the pin, and kept within the photo's top and
 * bottom.
 */
export function cardPlace(pin: Place, others: Place[]) {
  const x = pin.x / 10;
  const y = pin.y / 10;
  const across =
    cardSide(pin, others) === "right"
      ? { left: `calc(${String(x)}% + 36px)` }
      : { right: `calc(${String(100 - x)}% + 36px)` };
  const down =
    pin.y < 500
      ? { top: `max(16px, calc(${String(y)}% - 140px))` }
      : { bottom: `max(16px, calc(${String(100 - y)}% - 140px))` };
  return { ...across, ...down };
}

export function createLookReader(settings: CatalogSettings) {
  const sdk = new Medusa({
    baseUrl: settings.medusaBackendUrl,
    publishableKey: settings.medusaPublishableKey,
  });
  const copy = createSavedCopy<StoreLook[] | "unavailable">({
    none: "unavailable",
    freshSeconds: settings.catalogCacheSeconds,
    failure:
      "The looks could not be read from the backend: the last good copy is served, or the looks " +
      "are left out until it answers.",
    read: async (locale) => {
      const answer = await timed((signal) =>
        sdk.client.fetch<unknown>("/store/looks", {
          headers: { "x-medusa-locale": medusaLocales[locale] },
          signal,
        }),
      );
      return storeLooksSchema.parse(answer).looks;
    },
  });
  return { getStoreLooks: copy.get };
}

let shared: ReturnType<typeof createLookReader> | undefined;

/** The looks in one language, or "unavailable" when they, or the catalogue, were never read. */
export const getLooks = cache(async (locale: Locale): Promise<Look[] | "unavailable"> => {
  shared ??= createLookReader(readEnv(process.env));
  const [looks, catalogue] = await Promise.all([
    shared.getStoreLooks(locale),
    getCatalogue(locale),
  ]);
  if (looks === "unavailable" || catalogue === "unavailable") return "unavailable";
  return looksOf(looks, catalogue);
});
