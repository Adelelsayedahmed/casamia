import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../lib/bag-answers";
import { casamiaPanel } from "../../../lib/casamia-panel";
import { type OrderRecord, readOrder } from "../../../lib/order-view";
import type { Outcome } from "../../../lib/returns";
import { askedBy } from "../../../lib/staff";

/** The order's panel as it is after a change of one of its returns, or why it was refused. */
export async function answerReturnChange(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  outcome: Outcome,
): Promise<void> {
  if ("refused" in outcome) {
    refuse(res, outcome.refused);
    return;
  }
  const order = (await readOrder(req.scope, outcome.orderId)) as OrderRecord;
  res.json(await casamiaPanel(req.scope, order, askedBy(req).role));
}
