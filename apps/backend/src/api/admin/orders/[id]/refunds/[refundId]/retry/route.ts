import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../../../lib/order-lock";
import { moneyOf } from "../../../../../../../lib/order-payments";
import { movedSince, openFailures } from "../../../../../../../lib/order-refunds";
import { type OrderRecord, orderTotals, readOrder } from "../../../../../../../lib/order-view";
import { askedBy } from "../../../../../../../lib/staff";
import { refundService, sendRefunds } from "../../../../../../../workflows/refund";
import { RetryRefund } from "../../validators";

/**
 * "Try again" on a refund Paymob did not make (feature 004 phase 4, FR-018,
 * contracts/admin-api.md): while its money has still to go back, and is as the team saw it. Pressed
 * twice, it is sent once. Answers the panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = RetryRefund.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const { id: orderId, refundId } = req.params as { id: string; refundId: string };
  const again = await underOrderLock(req.scope, orderId, async () => {
    const order = await readOrder(req.scope, orderId);
    if (order === null) return "no_order" as const;
    const refund = order.order_refunds.find(({ id }) => id === refundId);
    if (refund === undefined) return "no_refund" as const;
    if (refund.status !== "failed") return "wrong_status" as const;
    const money = moneyOf(order, orderTotals(order).total);
    if (movedSince(money, body.data.seen)) return "money_moved" as const;
    const open = openFailures(order, money);
    if (!open.some(({ id }) => id === refundId)) return "nothing_to_refund" as const;
    await refundService(req.scope).updateOrderRefunds({
      id: refundId,
      status: "pending",
      failure: null,
      // Another try: Paymob gives it a number of its own.
      paymob_refund_id: null,
    });
    return [refund];
  });
  if (typeof again === "string") {
    refuse(res, again);
    return;
  }
  await sendRefunds(req.scope, orderId, again);
  res.json(
    await casamiaPanel(
      req.scope,
      (await readOrder(req.scope, orderId)) as OrderRecord,
      askedBy(req).role,
    ),
  );
}
