import { z } from "@medusajs/framework/zod";

/** Thousandths of the photo, from its left or its top (data-model.md `look_pin.x`, `look_pin.y`). */
const place = z.number().int().min(0).max(1000);

/**
 * A look from the "Looks" page (data-model.md D14), everything at once but its photo, which has the
 * photo panel's route. Several pins may stand on one product.
 */
export const SetLook = z
  .object({
    name: z.string().trim().min(1).max(80),
    /** Left empty, the English name shows on the Arabic site. */
    name_ar: z.string().trim().max(80),
    category_id: z.string().min(1).nullable(),
    hidden: z.boolean(),
    pins: z.array(z.object({ x: place, y: place, product_id: z.string().min(1) }).strict()).max(50),
  })
  .strict();

export type SetLookBody = z.infer<typeof SetLook>;

/** The order of the looks, first to last. */
export const SetLookOrder = z.object({ look_ids: z.array(z.string().min(1)) }).strict();

export type SetLookOrderBody = z.infer<typeof SetLookOrder>;
