import { z } from "@medusajs/framework/zod";

/** The shop order from the "Shop order" page (data-model.md D11): product ids, first to last. */
export const SetShopOrder = z
  .object({
    product_ids: z
      .array(z.string().min(1))
      .refine((ids) => new Set(ids).size === ids.length, { error: "Give each product once" }),
  })
  .strict();

export type SetShopOrderBody = z.infer<typeof SetShopOrder>;
