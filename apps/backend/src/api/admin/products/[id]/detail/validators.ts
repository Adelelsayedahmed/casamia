import { z } from "@medusajs/framework/zod";
import {
  DELIVERY_CLASSES,
  LEAD_TIME_MAX_WEEKS,
} from "../../../../../modules/product-detail/models/product-detail";

/** A product's Casamia details (data-model.md D7), from the "Casamia details" panel. */
export const SetProductDetail = z
  .object({
    lead_time_weeks: z.number().int().min(0).max(LEAD_TIME_MAX_WEEKS),
    delivery_class: z.enum(DELIVERY_CLASSES).default("team"),
    care_notes: z.string().trim().default(""),
  })
  .strict();

export type SetProductDetailBody = z.infer<typeof SetProductDetail>;
