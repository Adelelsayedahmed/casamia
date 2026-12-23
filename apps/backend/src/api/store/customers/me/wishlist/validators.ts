import { z } from "@medusajs/framework/zod";

/** Saving a piece to the wishlist (contracts/store-api.md "Accounts"). */
export const SaveToWishlist = z.object({ product_id: z.string().min(1) });
