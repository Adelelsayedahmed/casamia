// What the storefront accepts from the Store API (contracts/store-api.md). An answer that does not
// match counts as a failure: the last good copy is served instead (research R11). A single
// category that does not match is left out, and logged.
import { z } from "zod";

/** One category, as GET /store/product-categories returns it with CATEGORY_FIELDS. */
export const storeCategorySchema = z.object({
  id: z.string().min(1),
  handle: z.string().min(1),
  /** In the requested language; Medusa falls back to English without a translation (D1). */
  name: z.string().min(1),
  /** The card's caption (D3). */
  description: z.string().nullable(),
  rank: z.number().int(),
  parent_category_id: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()).nullable(),
  /** The photo from the category_media module (D2); missing when the category has none. */
  category_image: z
    .object({ url: z.url({ protocol: /^https?$/ }), alt_en: z.string(), alt_ar: z.string() })
    .nullish(),
});
export type StoreCategory = z.infer<typeof storeCategorySchema>;

/**
 * One page of the list. Each category is checked on its own (`storeCategorySchema`): one that does
 * not match is left out, not the whole page.
 */
export const storeCategoriesPageSchema = z.object({
  product_categories: z.array(z.unknown()),
  /** How many categories the Store API shows in all, on every page. */
  count: z.number().int().nonnegative(),
});

/** One collection, as GET /store/collections returns it with COLLECTION_FIELDS (D12). */
export const storeCollectionSchema = z.object({
  id: z.string().min(1),
  handle: z.string().min(1),
  /** In the requested language, falling back to English. */
  title: z.string().min(1),
  /** `hidden`, `rank` and `home_section` (D12). */
  metadata: z.record(z.string(), z.unknown()).nullish(),
  /** The photo from the category_media module, as a category's (D2). */
  category_image: z
    .object({ url: z.url({ protocol: /^https?$/ }), alt_en: z.string(), alt_ar: z.string() })
    .nullish(),
});
export type StoreCollection = z.infer<typeof storeCollectionSchema>;

/** One page of the collections; each is checked on its own (`storeCollectionSchema`). */
export const storeCollectionsPageSchema = z.object({
  collections: z.array(z.unknown()),
  count: z.number().int().nonnegative(),
});

const httpUrl = z.url({ protocol: /^https?$/ });
const metadata = z.record(z.string(), z.unknown()).nullish();
/** A size in cm, fractions kept as the owner typed them (data-model.md validation rules). */
const size = z.number().positive().nullish();

/** A limit of a custom size, in whole cm. */
const cm = z.number().int().positive();
const sideLimits = { length_min_cm: cm, length_max_cm: cm, width_min_cm: cm, width_max_cm: cm };

/** One product, as GET /store/products returns it with PRODUCT_FIELDS (contracts/store-api.md). */
export const storeProductSchema = z.object({
  id: z.string().min(1),
  handle: z.string().min(1),
  /** In the requested language, falling back to English (research R2). */
  title: z.string().min(1),
  material: z.string().nullish(),
  description: z.string().nullish(),
  created_at: z.string().min(1),
  metadata,
  collection_id: z.string().nullish(),
  images: z.array(z.object({ id: z.string().min(1), url: httpUrl, rank: z.number(), metadata })),
  categories: z.array(z.object({ id: z.string().min(1) })),
  tags: z.array(z.object({ id: z.string().min(1), value: z.string().min(1), metadata })),
  options: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      /** False for a shared option (Fabric, D9); a product's own options (its sizes) are true. */
      is_exclusive: z.boolean().nullish(),
      values: z.array(
        z.object({ id: z.string().min(1), value: z.string().min(1), rank: z.number().nullish() }),
      ),
    }),
  ),
  variants: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string(),
      length: size,
      width: size,
      height: size,
      manage_inventory: z.boolean(),
      /** Whether it can be ordered with none in stock (made to order); false for a one-off piece. */
      allow_backorder: z.boolean(),
      inventory_quantity: z.number().nullish(),
      options: z.array(z.object({ id: z.string().min(1) })),
      images: z.array(z.object({ id: z.string().min(1) })).nullish(),
      /** Missing when the variant has no EGP price. Prices include VAT (research R6). */
      calculated_price: z
        .object({
          calculated_amount: z.number().nonnegative(),
          original_amount: z.number().nonnegative(),
          calculated_price: z.object({ price_list_type: z.string().nullish() }).nullish(),
        })
        .nullish(),
    }),
  ),
  /** The Casamia details (D7); missing on a product the owner has not filled them in for. */
  product_detail: z
    .object({
      lead_time_weeks: z.number().int().min(0).max(52),
      delivery_class: z.enum(["parcel", "team"]),
      care_notes: z.string(),
    })
    .nullish(),
  /** The sides a customer can set and their limits (US4); missing on a product without a rule. */
  custom_size_rule: z
    .discriminatedUnion("measure", [
      z.object({ measure: z.literal("area"), ...sideLimits }),
      z.object({
        measure: z.literal("volume"),
        ...sideLimits,
        height_min_cm: cm,
        height_max_cm: cm,
      }),
    ])
    .nullish(),
});
export type StoreProduct = z.infer<typeof storeProductSchema>;

/** One page of the product list; each product is checked on its own (`storeProductSchema`). */
export const storeProductsPageSchema = z.object({
  products: z.array(z.unknown()),
  count: z.number().int().nonnegative(),
});

/** The regions, to find the Egypt region the prices are read in. */
export const storeRegionsSchema = z.object({
  regions: z.array(z.object({ id: z.string().min(1), currency_code: z.string() })),
});

/** The fabric library, as GET /store/fabrics returns it (contracts/store-api.md "Fabrics"). */
export const storeFabricsSchema = z.object({
  fabrics: z.array(
    z.object({
      optionValueId: z.string().min(1),
      name: z.string().min(1),
      photoUrl: httpUrl.nullable(),
      photoAlt: z.string(),
    }),
  ),
});
export type StoreFabric = z.infer<typeof storeFabricsSchema>["fabrics"][number];

const thousandths = z.number().int().min(0).max(1000);

/**
 * The looks, as GET /store/looks returns them (contracts/store-api.md "Looks"), without the room,
 * which nothing shows yet.
 */
export const storeLooksSchema = z.object({
  looks: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      photoUrl: httpUrl,
      photoAlt: z.string(),
      pins: z.array(z.object({ x: thousandths, y: thousandths, productId: z.string().min(1) })),
    }),
  ),
});
export type StoreLook = z.infer<typeof storeLooksSchema>["looks"][number];

/**
 * Approved reviews, as GET /store/products/:id/reviews and GET /store/reviews/homepage return them
 * (contracts/store-api.md "Reviews"), newest first; each in the language it was written in.
 */
export const storeReviewsSchema = z.object({
  reviews: z.array(
    z.object({
      id: z.string().min(1),
      display_name: z.string().min(1),
      body: z.string().min(1),
      locale: z.enum(["en", "ar"]),
      created_at: z.iso.datetime(),
    }),
  ),
});
export type StoreReview = z.infer<typeof storeReviewsSchema>["reviews"][number];

/** The price of a custom size, as POST /store/custom-size-prices answers (contracts/store-api.md). */
export const customSizePriceSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("priced"), amount: z.number().int().nonnegative() }),
  z.object({ status: z.literal("outside_limits") }),
]);
