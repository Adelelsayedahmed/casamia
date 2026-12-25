import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../lib/bag-answers";
import { moneyOf } from "../../lib/order-payments";
import { orderTotals, readOrder } from "../../lib/order-view";

/**
 * Medusa's own money buttons are closed for the team (feature 004, contracts/admin-api.md, research
 * R8): "Capture payment", a new payment collection, "Mark as paid", "Refund" and running a workflow
 * by its name answer 403 `use_casamia_panel`, so every payment and refund is made on the "Casamia order" panel, with its
 * way and day.
 *
 * Mounted without `methods`, as `closed` is: it then also sees the paths below its matcher, which
 * stay open.
 */
export function useCasamiaPanel(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): void {
  if (req.path === "/" && req.method === "POST") {
    refuse(res, "use_casamia_panel");
    return;
  }
  next();
}

/**
 * Medusa's own "Cancel order" is closed once money was paid on the order: it would refund every
 * payment in full by itself (FR-021), and the panel's asks what is kept first. With nothing paid it
 * stays open, as in feature 003.
 */
export async function cancelPaidOnPanel(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  if (req.path === "/" && req.method === "POST") {
    const order = await readOrder(req.scope, req.params.id as string);
    if (order !== null && moneyOf(order, orderTotals(order).total).net > 0) {
      refuse(res, "use_casamia_panel");
      return;
    }
  }
  next();
}
