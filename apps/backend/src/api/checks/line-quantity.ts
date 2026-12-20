import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

/**
 * A line's new quantity on Medusa's `POST /store/carts/:id/line-items/:line_id` is a whole number
 * from 0 to 99; 0 removes the line (feature 003, data-model.md `LineItem.quantity`, FR-004).
 *
 * Mounted without `methods`, so it answers before Medusa checks the body in its own words; it then
 * also sees `DELETE`, which it leaves alone.
 */
export function lineQuantity(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const quantity = (req.body as { quantity?: unknown } | undefined)?.quantity;
  if (
    req.method === "POST" &&
    !(typeof quantity === "number" && Number.isInteger(quantity) && quantity >= 0 && quantity <= 99)
  ) {
    res.status(400).json({
      code: "quantity",
      message: "The quantity must be a whole number from 0 to 99",
    });
    return;
  }
  next();
}
