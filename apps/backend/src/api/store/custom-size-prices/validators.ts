import { z } from "@medusajs/framework/zod";

/**
 * A custom size to price (contracts/store-api.md "Custom size price"): the shopper's product and
 * choice, and the sides in whole cm. A side outside the rule's limits is an answer, not an error;
 * a rule by volume also needs the height.
 */
export const AskCustomSizePrice = z
  .object({
    product_id: z.string().min(1),
    variant_id: z.string().min(1),
    length_cm: z.number().int(),
    width_cm: z.number().int(),
    height_cm: z.number().int().optional(),
  })
  .strict();

export type AskCustomSizePriceBody = z.infer<typeof AskCustomSizePrice>;
