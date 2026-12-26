import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { type OrderRecord, readOrder } from "../../../../../lib/order-view";
import { startReturn } from "../../../../../lib/returns";
import { askedBy } from "../../../../../lib/staff";
import { QuoteReturn } from "../../../../store/order-pages/[id]/[key]/returns/validators";

/**
 * A return the team starts by hand, for a customer who called or wrote (FR-037, contracts/admin-api.md
 * "Returns"): accepted at once, at any time after the delivery. Answers the panel (201).
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = QuoteReturn.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = req.params.id as string;
  if ((await readOrder(req.scope, orderId)) === null) {
    refuse(res, "no_order");
    return;
  }
  const refused = await startReturn(req.scope, orderId, body.data, req.auth_context.actor_id);
  if (refused !== null) {
    refuse(res, ...refused);
    return;
  }
  const order = (await readOrder(req.scope, orderId)) as OrderRecord;
  res.status(201).json(await casamiaPanel(req.scope, order, askedBy(req).role));
}
