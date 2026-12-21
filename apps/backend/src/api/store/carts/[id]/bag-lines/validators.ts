import { z } from "@medusajs/framework/zod";

/**
 * A piece to add (contracts/store-api.md "bag-lines"): the choice, how many, and a custom size's
 * measurements in whole cm. Any other field is dropped, a price among them: prices come from the
 * backend only (SC-003).
 */
export const AddBagLine = z.object({
  variant_id: z.string().min(1),
  quantity: z.number().int().min(1).max(99).default(1),
  custom_size: z
    .object({
      length_cm: z.number().int(),
      width_cm: z.number().int(),
      height_cm: z.number().int().optional(),
    })
    .optional(),
});
