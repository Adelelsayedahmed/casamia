import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { wishlistOf } from "../../../../../lib/wishlist";

/** The channels of the request's key: the wishlist shows the pieces sold there. */
export const channelsOf = (req: AuthenticatedMedusaRequest): string[] =>
  (req as unknown as MedusaStoreRequest).publishable_key_context.sales_channel_ids;

/** Changes the customer's wishlist one at a time, so a piece saved twice at once is saved once. */
export function underWishlistLock<T>(
  req: AuthenticatedMedusaRequest,
  change: () => Promise<T>,
): Promise<T> {
  return req.scope
    .resolve(Modules.LOCKING)
    .execute(`casamia-wishlist:${req.auth_context.actor_id}`, change, { timeout: 10 });
}

/**
 * Answers the customer's wishlist as it shows, in the request's language (contracts/store-api.md
 * "Accounts"). Never cached.
 */
export async function answerWishlist(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const { locale } = req as unknown as MedusaStoreRequest;
  res.json(await wishlistOf(req.scope, req.auth_context.actor_id, channelsOf(req), locale));
}
