import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../lib/bag-answers";
import { orderTotals, type PricedOrder } from "../../lib/order-view";

/**
 * Medusa's "Edit order" takes what the shop never sells: more than 99 of a piece, half a pound, a
 * code left worth more than its pieces. The amounts of such an order can't be worked out, so its page,
 * its panel and its emails would fail from then on. It is worked out here as the change leaves it,
 * and not taken when that can't be done (feature 005, T132).
 */
export async function orderEdit(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const preview = await req.scope
    .resolve(Modules.ORDER)
    .previewOrderChange(req.params.id as string);
  // Medusa's amounts are big numbers; as JSON they are numbers.
  const { items, shipping_methods } = JSON.parse(JSON.stringify(preview)) as PricedOrder;
  try {
    // A piece taken off is still in it, with none left.
    orderTotals({ items: items.filter(({ quantity }) => quantity > 0), shipping_methods });
  } catch {
    refuse(res, "edit_amounts");
    return;
  }
  next();
}
