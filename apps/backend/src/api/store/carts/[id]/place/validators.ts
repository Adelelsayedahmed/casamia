import { z } from "@medusajs/framework/zod";

/**
 * Placing the bag (contracts/store-api.md "Checkout"): the total the shopper saw, in whole pounds,
 * the checkout's language, and how it is paid. Any other field, an amount included, is ignored
 * (SC-003).
 */
export const PlaceBag = z.object({
  expected_total: z.number().int().min(0),
  locale: z.enum(["en", "ar"]),
  // Feature 004: missing means cash on delivery, so 003's storefront keeps working mid-deploy.
  payment: z.enum(["cash_on_delivery", "online"]).default("cash_on_delivery"),
});
