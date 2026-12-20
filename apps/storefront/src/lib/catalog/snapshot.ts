// The catalogue snapshot (research R3, contracts/store-api.md): every published product in one
// language, read from the Store API in pages of 50, checked one by one, and kept with the same
// saved-copy rule as the categories (saved-copy.ts). Every listing, count and product page is
// worked out from it on the storefront server. Server-side only.
import Medusa from "@medusajs/js-sdk";
import { cache } from "react";
import type { Locale } from "@/i18n/locales";
import { readEnv } from "@/lib/env";
import type { SizeRule } from "./custom-size";
import { type CatalogSettings, medusaLocales } from "./navigation";
import { readAllPages, timed } from "./pages";
import { createSavedCopy } from "./saved-copy";
import {
  type StoreProduct,
  storeProductSchema,
  storeProductsPageSchema,
  storeRegionsSchema,
} from "./schema";

/** A product as the pages use it, in one language (contracts/store-api.md). */
export interface CatalogueProduct {
  id: string;
  handle: string;
  name: string;
  materialLine: string | null;
  description: string | null;
  careNotes: string | null;
  createdAt: string;
  /** The owner's order (D11): a whole number, or null for "at the end". */
  rank: number | null;
  /** In the owner's order; alt is the photo's own text or the product's name (D8). */
  photos: { url: string; alt: string; variantIds: string[] }[];
  categoryIds: string[];
  collectionId: string | null;
  /** Only tags that are a colour or a material (D10). */
  tags: { id: string; name: string; kind: "colour" | "material" }[];
  options: {
    id: string;
    title: string;
    /** A shared option (Fabric, D9); the product's own options, its sizes, are not. */
    shared: boolean;
    values: { id: string; value: string; rank: number | null }[];
  }[];
  /** Only choices with a price. */
  variants: {
    id: string;
    title: string;
    optionValueIds: string[];
    lengthCm: number | null;
    widthCm: number | null;
    heightCm: number | null;
    /** What the shopper pays, VAT included, the sale applied. */
    priceEgp: number;
    regularPriceEgp: number;
    onSale: boolean;
    /** In stock at the Workshop (R17); otherwise the lead time shows. */
    readyToShip: boolean;
    /**
     * None left of a piece that is not made again (stock counted, none in stock, not orderable
     * without): "Sold out", and it cannot be added (feature 003, FR-008).
     */
    soldOut: boolean;
  }[];
  leadTimeWeeks: number | null;
  /** "parcel" by courier; "team" delivered and installed by Casamia's team (data-model.md D7). */
  deliveryClass: "parcel" | "team";
  /** The sizes a customer can set (US4); null sells the standard sizes only. */
  sizeRule: SizeRule | null;
}

/** The whole catalogue in one language, or "unavailable" when it has never been read. */
export type Catalogue = CatalogueProduct[] | "unavailable";

/**
 * The fields of contracts/store-api.md. The choices
 * (variants), most of the answer, come with only the fields the site uses (code review of
 * 16 Dec 2026: 40% less per choice). The smaller parts come whole: the backend leaves out some
 * of their fields when they are named one by one (the tags' kind, the categories).
 */
export const PRODUCT_FIELDS = [
  "id,handle,title,material,description,created_at,metadata,collection_id",
  "*images,*categories,*tags,*options,*options.values",
  "variants.id,variants.title,variants.length,variants.width,variants.height",
  "variants.manage_inventory,variants.allow_backorder,+variants.inventory_quantity",
  "variants.options.id,*variants.images",
  "*variants.calculated_price",
  "product_detail.lead_time_weeks,product_detail.delivery_class,product_detail.care_notes",
  "custom_size_rule.measure,custom_size_rule.length_min_cm,custom_size_rule.length_max_cm",
  "custom_size_rule.width_min_cm,custom_size_rule.width_max_cm",
  "custom_size_rule.height_min_cm,custom_size_rule.height_max_cm",
].join(",");

/** The most products one answer holds; the site asks for the next page until it has them all. */
const LIMIT = 50;

export interface CatalogueReader {
  getCatalogue(locale: Locale): Promise<Catalogue>;
}

export function createCatalogueReader(settings: CatalogSettings): CatalogueReader {
  const sdk = new Medusa({
    baseUrl: settings.medusaBackendUrl,
    publishableKey: settings.medusaPublishableKey,
  });
  /**
   * The region whose currency is the pound (the seed's Egypt region): prices are read in it. It is
   * looked up once, for as long as the server runs.
   */
  let regionId: string | undefined;
  const poundRegion = async () => {
    const { regions } = storeRegionsSchema.parse(
      await timed((signal) =>
        sdk.client.fetch<unknown>("/store/regions", {
          query: { fields: "id,currency_code", limit: 50 },
          signal,
        }),
      ),
    );
    const region = regions.find((r) => r.currency_code.toLowerCase() === "egp");
    if (!region) throw new Error("The backend has no region with prices in EGP.");
    return region.id;
  };
  const copy = createSavedCopy<Catalogue>({
    none: "unavailable",
    freshSeconds: settings.catalogCacheSeconds,
    failure:
      "The catalogue could not be read from the backend: the last good copy is served, or the " +
      "product pages say the catalogue is unavailable until it answers.",
    read: async (locale) => {
      regionId ??= await poundRegion();
      const region = regionId;
      const products = await readAllPages({
        page: async (offset, signal) => {
          const answer = await sdk.client.fetch<unknown>("/store/products", {
            // In id order, so the pages neither repeat nor skip a product.
            query: { fields: PRODUCT_FIELDS, region_id: region, limit: LIMIT, offset, order: "id" },
            headers: { "x-medusa-locale": medusaLocales[locale] },
            signal,
          });
          const page = storeProductsPageSchema.parse(answer);
          return { records: page.products, count: page.count };
        },
        item: storeProductSchema,
        mismatch:
          "A product from the backend does not match what the site reads, so it is left out:",
      });
      return products.flatMap((product) => toCatalogueProduct(product, locale) ?? []);
    },
  });
  return { getCatalogue: copy.get };
}

const text = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
};

const isKind = (kind: unknown): kind is "colour" | "material" =>
  kind === "colour" || kind === "material";

/** The product as the pages use it; null when none of its choices has a price. */
export function toCatalogueProduct(product: StoreProduct, locale: Locale): CatalogueProduct | null {
  const variants = product.variants.flatMap((variant) => {
    const price = variant.calculated_price;
    if (!price) return [];
    return [
      {
        id: variant.id,
        title: variant.title,
        optionValueIds: variant.options.map((o) => o.id),
        lengthCm: variant.length ?? null,
        widthCm: variant.width ?? null,
        heightCm: variant.height ?? null,
        priceEgp: price.calculated_amount,
        regularPriceEgp: price.original_amount,
        onSale: price.calculated_price?.price_list_type === "sale",
        readyToShip: variant.manage_inventory && (variant.inventory_quantity ?? 0) > 0,
        soldOut:
          variant.manage_inventory &&
          !variant.allow_backorder &&
          (variant.inventory_quantity ?? 0) <= 0,
      },
    ];
  });
  if (variants.length === 0) return null;

  const altKey = locale === "ar" ? "alt_ar" : "alt_en";
  const priced = new Set(variants.map((v) => v.id));
  const photos = [...product.images]
    .sort((a, b) => a.rank - b.rank)
    .map((image) => {
      const alt = text(typeof image.metadata?.[altKey] === "string" ? image.metadata[altKey] : "");
      return {
        url: image.url,
        alt: alt ?? product.title,
        // The choices this photo shows, as set in the admin's Media (none: the whole product).
        variantIds: product.variants
          .filter((v) => priced.has(v.id) && v.images?.some((i) => i.id === image.id))
          .map((v) => v.id),
      };
    });
  const rank = product.metadata?.rank;
  const detail = product.product_detail;

  return {
    id: product.id,
    handle: product.handle,
    name: product.title,
    materialLine: text(product.material),
    description: text(product.description),
    careNotes: text(detail?.care_notes),
    createdAt: product.created_at,
    rank: typeof rank === "number" && Number.isInteger(rank) ? rank : null,
    photos,
    categoryIds: product.categories.map((c) => c.id),
    collectionId: product.collection_id ?? null,
    tags: product.tags.flatMap((tag) => {
      const kind = tag.metadata?.kind;
      return isKind(kind) ? [{ id: tag.id, name: tag.value, kind }] : [];
    }),
    options: product.options.map((option) => ({
      id: option.id,
      title: option.title,
      shared: option.is_exclusive === false,
      values: option.values.map((v) => ({ id: v.id, value: v.value, rank: v.rank ?? null })),
    })),
    variants,
    leadTimeWeeks: detail?.lead_time_weeks ?? null,
    deliveryClass: detail?.delivery_class ?? "team",
    sizeRule: toSizeRule(product.custom_size_rule),
  };
}

/** The rule as the product page uses it. */
function toSizeRule(rule: StoreProduct["custom_size_rule"]): SizeRule | null {
  if (!rule) return null;
  return {
    lengthCm: { min: rule.length_min_cm, max: rule.length_max_cm },
    widthCm: { min: rule.width_min_cm, max: rule.width_max_cm },
    heightCm:
      rule.measure === "volume" ? { min: rule.height_min_cm, max: rule.height_max_cm } : null,
  };
}

let shared: CatalogueReader | undefined;

/**
 * The catalogue in one language. The copies live as long as the server process; within one visit
 * it is read once (React's cache lasts one request).
 */
export const getCatalogue = cache((locale: Locale): Promise<Catalogue> => {
  shared ??= createCatalogueReader(readEnv(process.env));
  return shared.getCatalogue(locale);
});

/**
 * The catalogue for a page that is about products (FR-050): the saved copy while the backend is
 * down; with none, the error page ("Try again"), never an empty shop or a 404.
 */
export async function pageCatalogue(locale: Locale): Promise<CatalogueProduct[]> {
  const catalogue = await getCatalogue(locale);
  if (catalogue === "unavailable") {
    throw new Error("The catalogue has never been read from the backend, so the page cannot draw.");
  }
  return catalogue;
}
