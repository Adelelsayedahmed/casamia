import { z } from "@medusajs/framework/zod";

/** "Write a review" (contracts/store-api.md "Orders"); lengths are checked once trimmed. */
export const WriteReview = z.object({
  product_id: z.string().max(100),
  display_name: z.string().max(1_000),
  body: z.string().max(10_000),
  locale: z.enum(["en", "ar"]),
});
