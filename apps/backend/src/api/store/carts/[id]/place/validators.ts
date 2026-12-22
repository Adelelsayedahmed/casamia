import { z } from "@medusajs/framework/zod";

/**
 * Placing the bag (contracts/store-api.md "Checkout"): the total the shopper saw, in whole pounds,
 * and the checkout's language. Any other field, an amount included, is ignored (SC-003).
 */
export const PlaceBag = z.object({
  expected_total: z.number().int().min(0),
  locale: z.enum(["en", "ar"]),
});
