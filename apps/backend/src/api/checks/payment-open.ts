import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../lib/bag-answers";
import { heldBagView, isHeld } from "../store/carts/[id]/answer-bag";

/** The routes below `/store/carts/:id` that change a bag, and the methods that do. */
const CHANGES: [RegExp, string[]][] = [
  [/^\/$/, ["POST"]],
  [/^\/bag-lines\/?$/, ["POST"]],
  [/^\/line-items\/[^/]+\/?$/, ["POST", "DELETE"]],
  [/^\/coupon\/?$/, ["POST", "DELETE"]],
  [/^\/shipping-methods\/?$/, ["POST"]],
];

/**
 * While a payment is open for a bag, nothing changes it (feature 004, data-model.md D33,
 * contracts/store-api.md): its lines, quantities, code, details and delivery answer `payment_open`
 * with the bag, and the shopper first lets go of the payment. Mounted on `/store/carts/:id` without
 * `methods`, so it sees the routes below it and answers before Medusa's own checks.
 */
export async function paymentOpen(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const changes = CHANGES.some(
    ([path, methods]) => path.test(req.path) && methods.includes(req.method),
  );
  const cartId = req.params.id as string;
  if (!changes || !(await isHeld(req.scope, cartId))) {
    next();
    return;
  }
  refuse(res, "payment_open", { bag: await heldBagView(req.scope, cartId, req.locale) });
}
