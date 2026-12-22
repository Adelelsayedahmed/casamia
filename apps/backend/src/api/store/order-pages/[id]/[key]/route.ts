import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { keyMatches } from "../../../../../lib/order-key";
import { orderView, readOrder } from "../../../../../lib/order-view";

/**
 * The order's private page (contracts/store-api.md "Orders", research R8, FR-024): the order for
 * its id and key, in the asked language. A wrong id or key answers the same `not_found`, so a link
 * cannot be guessed one part at a time. Never cached.
 */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const order = await readOrder(req.scope, req.params.id as string);
  if (order === null || !keyMatches(req.params.key as string, order.metadata?.page_key_hash)) {
    refuse(res, "no_order");
    return;
  }
  res.json(await orderView(req.scope, order, req.locale));
}
