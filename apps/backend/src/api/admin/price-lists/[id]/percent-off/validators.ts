import { z } from "@medusajs/framework/zod";

/**
 * A "% off" from the price list's panel (data-model.md D13): a whole percentage from 1 to 90 and
 * the chosen variants, each once. Medusa words the 400 messages itself.
 */
export const SetPercentOff = z
  .object({
    percent: z.number().int().min(1).max(90),
    variant_ids: z
      .array(z.string().min(1))
      .min(1)
      .refine((ids) => new Set(ids).size === ids.length, { error: "Give each variant once" }),
  })
  .strict();

export type SetPercentOffBody = z.infer<typeof SetPercentOff>;
