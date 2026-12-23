import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { savedItems, shownPieces } from "../../../../../lib/wishlist";
import { saveToWishlistWorkflow } from "../../../../../workflows/wishlist";
import { answerWishlist, channelsOf, underWishlistLock } from "./answer";
import { SaveToWishlist } from "./validators";

/**
 * The customer's wishlist (contracts/store-api.md "Accounts", FR-036): the pieces they saved,
 * newest first, at today's prices; hidden pieces left out.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  await answerWishlist(req, res);
}

/**
 * Saves a piece shown in the shop; saving a saved piece again does nothing. Answers the wishlist.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = SaveToWishlist.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const productId = body.data.product_id;
  const customerId = req.auth_context.actor_id;
  const saved = await underWishlistLock(req, async () => {
    const shown = await shownPieces(req.scope, [productId], channelsOf(req));
    if (!shown.has(productId)) return false;
    const items = await savedItems(req.scope, customerId);
    if (!items.some((item) => item.productId === productId)) {
      await saveToWishlistWorkflow(req.scope).run({
        input: { customer_id: customerId, product_id: productId },
      });
    }
    return true;
  });
  if (!saved) {
    refuse(res, "not_found");
    return;
  }
  await answerWishlist(req, res);
}
