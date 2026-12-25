import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../lib/order-lock";
import { moneyOf } from "../../../../../lib/order-payments";
import { type OrderRecord, orderTotals, readOrder } from "../../../../../lib/order-view";
import { recordPaymentWorkflow } from "../../../../../workflows/record-payment";
import { RecordPayment } from "./validators";

/**
 * "Record payment" on the "Casamia order" panel (feature 004, FR-013, contracts/admin-api.md): a
 * payment taken by hand, up to what is still to pay, on an order not cancelled. Checked again under
 * the order's lock, so two team members recording at once never pay it twice (SC-003). The customer
 * is emailed "Payment received". Answers the panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = RecordPayment.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid", { message: (body.error.issues[0] as { message: string }).message });
    return;
  }
  const orderId = req.params.id as string;
  const answer = await underOrderLock(req.scope, orderId, async () => {
    const order = await readOrder(req.scope, orderId);
    if (order === null) return "no_order" as const;
    const money = moneyOf(order, orderTotals(order).total);
    if (money.cancelled) return "cancelled" as const;
    if (money.stillToPay === 0) return "nothing_to_pay" as const;
    if (body.data.amount > money.stillToPay) return "too_much" as const;
    await recordPaymentWorkflow(req.scope).run({
      input: {
        order_id: orderId,
        amount: body.data.amount,
        way: body.data.way,
        paid_on: body.data.paidOn,
        note: body.data.note,
        recorded_by: req.auth_context.actor_id,
        notify: true,
      },
    });
    return casamiaPanel(req.scope, (await readOrder(req.scope, orderId)) as OrderRecord);
  });
  if (typeof answer === "string") {
    refuse(res, answer);
    return;
  }
  res.status(201).json(answer);
}
