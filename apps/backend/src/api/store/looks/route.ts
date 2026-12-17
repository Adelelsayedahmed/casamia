import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { readLooks } from "../../../lib/looks";

/** A look as the storefront reads it (contracts/store-api.md "Looks"). */
export interface StoreLook {
  id: string;
  name: string;
  photoUrl: string;
  photoAlt: string;
  /** The room it belongs to, if any. */
  categoryId: string | null;
  pins: { x: number; y: number; productId: string }[];
}

/**
 * The shown looks that have a photo, in the owner's order, in the request's language (falling back
 * to English). A photo without an alt text in that language is described by the look's name.
 */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  const arabic = req.locale?.startsWith("ar") ?? false;
  const looks = (await readLooks(req.scope, { hidden: false }, req.locale)).flatMap(
    ({ id, name, pins, product_category, category_image: photo }): StoreLook[] => {
      if (!photo) return [];
      const alt = arabic ? photo.alt_ar : photo.alt_en;
      return [
        {
          id,
          name,
          photoUrl: photo.url,
          photoAlt: alt === "" ? name : alt,
          categoryId: product_category?.id ?? null,
          pins: pins.map(({ x, y, product }) => ({ x, y, productId: product.id })),
        },
      ];
    },
  );
  res.json({ looks });
}
