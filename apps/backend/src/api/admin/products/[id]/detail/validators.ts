import { z } from "@medusajs/framework/zod";
import {
  DELIVERY_CLASSES,
  LEAD_TIME_MAX_WEEKS,
  SOLD_AS,
} from "../../../../../modules/product-detail/models/product-detail";

/**
 * A product's Casamia details (data-model.md D7), from the "Casamia details" panel. A piece made to
 * order needs its lead time; one sold from stock has none to show, so the panel leaves it out.
 */
export const SetProductDetail = z
  .object({
    sold_as: z.enum(SOLD_AS).default("made_to_order"),
    lead_time_weeks: z.number().int().min(0).max(LEAD_TIME_MAX_WEEKS).optional(),
    delivery_class: z.enum(DELIVERY_CLASSES).default("team"),
    care_notes: z.string().trim().default(""),
  })
  .strict()
  .superRefine(({ sold_as, lead_time_weeks }, context) => {
    if (sold_as === "made_to_order" && lead_time_weeks === undefined) {
      context.addIssue({
        code: "invalid_type",
        expected: "number",
        input: undefined,
        path: ["lead_time_weeks"],
      });
    }
  });

export type SetProductDetailBody = z.infer<typeof SetProductDetail>;
