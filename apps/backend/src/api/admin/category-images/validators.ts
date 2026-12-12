import { z } from "@medusajs/framework/zod";

/**
 * A category's photo, after the admin uploaded it with POST /admin/uploads, and its alt text in
 * both languages (data-model.md D2, FR-037). Alt text left empty falls back to the category name.
 */
export const SetCategoryImage = z
  .object({
    category_id: z.string().min(1),
    url: z.url({ protocol: /^https?$/ }),
    file_id: z.string().min(1),
    alt_en: z.string().trim().max(300).default(""),
    alt_ar: z.string().trim().max(300).default(""),
  })
  .strict();

export type SetCategoryImageBody = z.infer<typeof SetCategoryImage>;
