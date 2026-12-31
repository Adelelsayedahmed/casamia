import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../lib/bag-answers";
import { lineTotal } from "../../lib/bag-money";
import { orderStatus, orderTotals, type PricedOrder, readOrder } from "../../lib/order-view";

/**
 * "Edit order" is not begun once the order is delivered: a piece added then would never be made, sent or
 * taken back. Medusa's page says why and goes back to the order. One already begun keeps it from being
 * delivered until it is confirmed or cancelled.
 */
export async function beginEdit(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const { order_id } = req.validatedBody as { order_id: string };
  const order = await readOrder(req.scope, order_id);
  // Medusa answers for an order that is not there.
  if (order !== null && orderStatus(order).status === "delivered") {
    refuse(res, "edit_delivered");
    return;
  }
  next();
}

/** Whether every line, and the order with them, comes to an amount the shop can work out. */
function comesOut({ items, shipping_methods }: PricedOrder): boolean {
  // A piece taken off is still in it, with none left.
  const left = items.filter(({ quantity }) => quantity > 0);
  try {
    orderTotals({ items: left, shipping_methods });
  } catch {
    return false;
  }
  // Returns and reports go by the line: a code may not take more off one than it costs.
  return left.every(({ unit_price, quantity, adjustments }) => {
    const off = adjustments.reduce((sum, { amount }) => sum + Number(amount), 0);
    return off <= lineTotal(unit_price, quantity);
  });
}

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
  if (!comesOut(JSON.parse(JSON.stringify(preview)) as PricedOrder)) {
    refuse(res, "edit_amounts");
    return;
  }
  next();
}
