import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../../../lib/order-lock";
import { type OrderRecord, readOrder } from "../../../../../../../lib/order-view";
import { askedBy } from "../../../../../../../lib/staff";
import { transferSent } from "../../../../../../../workflows/refund";

/**
 * "Record as sent" on a bank transfer (feature 004 phase 4, FR-019, contracts/admin-api.md): the
 * team made it today. The customer is emailed. Answers the panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const { id: orderId, refundId } = req.params as { id: string; refundId: string };
  const answer = await underOrderLock(req.scope, orderId, async () => {
    const order = await readOrder(req.scope, orderId);
    if (order === null) return "no_order" as const;
    const refund = order.order_refunds.find(({ id }) => id === refundId);
    if (refund === undefined) return "no_refund" as const;
    if (refund.status !== "to_send") return "wrong_status" as const;
    await transferSent(req.scope, orderId, refundId, req.auth_context.actor_id);
    return casamiaPanel(
      req.scope,
      (await readOrder(req.scope, orderId)) as OrderRecord,
      askedBy(req).role,
    );
  });
  if (typeof answer === "string") {
    refuse(res, answer);
    return;
  }
  res.json(answer);
}
