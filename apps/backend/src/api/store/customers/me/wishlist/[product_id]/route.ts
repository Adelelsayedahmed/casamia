import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { savedItems } from "../../../../../../lib/wishlist";
import { removeFromWishlistWorkflow } from "../../../../../../workflows/wishlist";
import { answerWishlist, underWishlistLock } from "../answer";

/**
 * Removes a piece from the customer's wishlist (contracts/store-api.md "Accounts"); a piece not
 * saved changes nothing. Answers the wishlist.
 */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const productId = req.params.product_id as string;
  await underWishlistLock(req, async () => {
    const ids = (await savedItems(req.scope, req.auth_context.actor_id))
      .filter((item) => item.productId === productId)
      .map((item) => item.id);
    if (ids.length > 0) await removeFromWishlistWorkflow(req.scope).run({ input: { ids } });
  });
  await answerWishlist(req, res);
}
