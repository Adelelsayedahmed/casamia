import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../../lib/order-lock";
import { moneyOf, paymentsOf } from "../../../../../../lib/order-payments";
import { removable } from "../../../../../../lib/order-refunds";
import { type OrderRecord, orderTotals, readOrder } from "../../../../../../lib/order-view";
import { askedBy } from "../../../../../../lib/staff";
import { removePaymentWorkflow } from "../../../../../../workflows/remove-payment";

/**
 * "Remove" on the "Casamia order" panel (feature 004, FR-015, contracts/admin-api.md): a payment
 * the team recorded by mistake stops counting, and stays on the order with who removed it and when.
 * A payment made online can't be removed, nor one whose money went back, or is on its way (phase
 * 4). Under the order's lock, so it is removed once. No email.
 * Answers the panel.
 */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const orderId = req.params.id as string;
  const answer = await underOrderLock(req.scope, orderId, async () => {
    const order = await readOrder(req.scope, orderId);
    if (order === null) return "no_order" as const;
    const payment = paymentsOf(order).find(
      (entry) => entry.collectionId === req.params.collectionId,
    );
    if (payment === undefined) return "no_payment" as const;
    if (payment.way === "online") return "online_payment" as const;
    if (payment.removed !== null) return "already_removed" as const;
    if (!removable(order, moneyOf(order, orderTotals(order).total), payment)) {
      return "has_refunds" as const;
    }
    await removePaymentWorkflow(req.scope).run({
      input: {
        order_id: orderId,
        payment_id: payment.paymentId,
        amount: payment.amount,
        removed_by: req.auth_context.actor_id,
        ...(payment.requestId === undefined ? {} : { request_id: payment.requestId }),
      },
    });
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
