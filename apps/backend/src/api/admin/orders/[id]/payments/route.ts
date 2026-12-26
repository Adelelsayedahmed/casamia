import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../lib/order-lock";
import { moneyOf } from "../../../../../lib/order-payments";
import { type OrderRecord, orderTotals, readOrder } from "../../../../../lib/order-view";
import { askedBy } from "../../../../../lib/staff";
import { openRequest, type PaymentRequestRecord } from "../../../../../lib/payment-requests";
import { recordPaymentWorkflow } from "../../../../../workflows/record-payment";
import { RecordPayment } from "./validators";

/**
 * "Record payment" on the "Casamia order" panel (feature 004, FR-013, contracts/admin-api.md): a
 * payment taken by hand, up to what is still to pay, on an order not cancelled. Checked again under
 * the order's lock, so two team members recording at once never pay it twice (SC-003). The customer
 * is emailed "Payment received". Paying a waiting request this way ends its link (US2 scenario 6).
 * Answers the panel.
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
    // A request it pays gives the amount: the one waiting, never more than is still to pay.
    const { requestId } = body.data;
    const request = openRequest(order.payment_requests);
    if (requestId !== undefined && request?.id !== requestId) return "no_request_waiting" as const;
    const amount = body.data.amount ?? (request as PaymentRequestRecord).amount;
    if (amount > money.stillToPay) return "too_much" as const;
    await recordPaymentWorkflow(req.scope).run({
      input: {
        order_id: orderId,
        amount,
        way: body.data.way,
        paid_on: body.data.paidOn,
        note: body.data.note,
        recorded_by: req.auth_context.actor_id,
        notify: true,
        ...(requestId === undefined ? {} : { request_id: requestId }),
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
  res.status(201).json(answer);
}
