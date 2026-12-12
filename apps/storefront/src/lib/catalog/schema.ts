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
