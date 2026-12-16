import { z } from "@medusajs/framework/zod";

/** The longest description of a photo, as for category photos. */
export const ALT_MAX = 300;

/**
 * The "Photo descriptions" panel (data-model.md D8): each photo's English and Arabic description
 * (`ProductImage.metadata.alt_en`, `alt_ar`). An empty one is cleared; the site then uses the
 * product's name.
 */
export const SetImageTexts = z
  .array(
    z
      .object({
        image_id: z.string().min(1),
        alt_en: z.string().trim().max(ALT_MAX),
        alt_ar: z.string().trim().max(ALT_MAX),
      })
      .strict(),
  )
  .min(1);

export type SetImageTextsBody = z.infer<typeof SetImageTexts>;
