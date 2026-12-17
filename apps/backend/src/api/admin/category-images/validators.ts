import { z } from "@medusajs/framework/zod";
import { ALT_MAX } from "../../../lib/alt-text";

export const PHOTO_OWNERS = ["category_id", "collection_id", "look_id", "option_value_id"] as const;
export type PhotoOwnerField = (typeof PHOTO_OWNERS)[number];

/**
 * A photo, after the admin uploaded it with POST /admin/uploads, and its alt text in both
 * languages, for its owner: a category (data-model.md D2, FR-037), a collection (feature 002 D12),
 * a look (D14) or a fabric, which is a value of the shared option "Fabric" (D9). Alt text left
 * empty falls back to the owner's name.
 */
export const SetCategoryImage = z
  .object({
    category_id: z.string().min(1).optional(),
    collection_id: z.string().min(1).optional(),
    look_id: z.string().min(1).optional(),
    option_value_id: z.string().min(1).optional(),
    url: z.url({ protocol: /^https?$/ }),
    file_id: z.string().min(1),
    alt_en: z.string().trim().max(ALT_MAX).default(""),
    alt_ar: z.string().trim().max(ALT_MAX).default(""),
  })
  .strict()
  .refine((body) => PHOTO_OWNERS.filter((owner) => body[owner] !== undefined).length === 1, {
    error:
      "Give the photo's one owner: a category_id, a collection_id, a look_id or an option_value_id",
  });

export type SetCategoryImageBody = z.infer<typeof SetCategoryImage>;
