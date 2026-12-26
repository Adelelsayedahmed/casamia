import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { readOrder } from "../../../../../lib/order-view";
import { askedBy } from "../../../../../lib/staff";

/**
 * The "Casamia order" panel (contracts/admin-api.md "New panels", data-model.md D17, D25): what
 * Medusa's own order page does not show (lib/casamia-panel.ts).
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const order = await readOrder(req.scope, req.params.id as string);
  if (order === null) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This order was not found");
  }
  res.json(await casamiaPanel(req.scope, order, askedBy(req).role));
}
