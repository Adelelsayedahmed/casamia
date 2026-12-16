import { z } from "@medusajs/framework/zod";
import { ALT_MAX } from "../../../lib/alt-text";

/**
 * A photo, after the admin uploaded it with POST /admin/uploads, and its alt text in both
 * languages, for its owner: a category (data-model.md D2, FR-037) or a fabric, which is a value of
 * the shared option "Fabric" (feature 002 D9). Alt text left empty falls back to the owner's name.
 */
export const SetCategoryImage = z
  .object({
    category_id: z.string().min(1).optional(),
    option_value_id: z.string().min(1).optional(),
    url: z.url({ protocol: /^https?$/ }),
    file_id: z.string().min(1),
    alt_en: z.string().trim().max(ALT_MAX).default(""),
    alt_ar: z.string().trim().max(ALT_MAX).default(""),
  })
  .strict()
  .refine((body) => (body.category_id === undefined) !== (body.option_value_id === undefined), {
    error: "Give the photo's owner: a category_id or an option_value_id, not both",
  });

export type SetCategoryImageBody = z.infer<typeof SetCategoryImage>;
