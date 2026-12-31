import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../lib/bag-answers";
import { lineTotal } from "../../lib/bag-money";
import { orderStatus, orderTotals, type PricedOrder, readOrder } from "../../lib/order-view";

/** Whether it was delivered: a piece added now would never be made, sent or taken back. */
async function delivered(req: MedusaRequest, orderId: string): Promise<boolean> {
  const order = await readOrder(req.scope, orderId);
  // Medusa answers for an order that is not there.
  return order !== null && orderStatus(order).status === "delivered";
}

/** "Edit order" is not begun on a delivered order; Medusa's page says why and goes back to it. */
export async function beginEdit(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  if (await delivered(req, (req.validatedBody as { order_id: string }).order_id)) {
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
 * and not taken when that can't be done, nor once the order is delivered (feature 005, T132).
 */
export async function orderEdit(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const orderId = req.params.id as string;
  if (await delivered(req, orderId)) {
    refuse(res, "edit_delivered");
    return;
  }
  const preview = await req.scope.resolve(Modules.ORDER).previewOrderChange(orderId);
  // Medusa's amounts are big numbers; as JSON they are numbers.
  if (!comesOut(JSON.parse(JSON.stringify(preview)) as PricedOrder)) {
    refuse(res, "edit_amounts");
    return;
  }
  next();
}
