import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../lib/order-lock";
import { bankTransferAllowed, refundableNow, refundReason } from "../../../../../lib/order-money";
import { moneyOf } from "../../../../../lib/order-payments";
import { movedSince, onlinePaid } from "../../../../../lib/order-refunds";
import { type OrderRecord, orderTotals, readOrder } from "../../../../../lib/order-view";
import { askedBy } from "../../../../../lib/staff";
import { addRefunds, sendRefunds } from "../../../../../workflows/refund";
import { MakeRefund } from "./validators";

/**
 * "Refund" on the "Casamia order" panel (feature 004 phase 4, FR-018 to FR-020,
 * contracts/admin-api.md): money owed back, through Paymob or by bank transfer, or money given back
 * through Paymob on an order not cancelled. Written under the order's lock, up to what can still go
 * back (contracts/money.md), and only while the money is as the team saw it, so two at once never
 * send it twice; then Paymob is asked. One Paymob refuses stays on the order as failed, with its
 * reason. Answers the panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = MakeRefund.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid", { message: (body.error.issues[0] as { message: string }).message });
    return;
  }
  const refund = body.data;
  const orderId = req.params.id as string;
  const added = await underOrderLock(req.scope, orderId, async () => {
    const order = await readOrder(req.scope, orderId);
    if (order === null) return "no_order" as const;
    const money = moneyOf(order, orderTotals(order).total);
    if (movedSince(money, refund.seen)) return "money_moved" as const;
    let max = bankTransferAllowed(money);
    let wholeOnly = false;
    if (refund.way === "paymob") {
      const payment = onlinePaid(order).find(({ id }) => id === refund.paymentId);
      if (payment === undefined) return "no_payment" as const;
      ({ max, wholeOnly } = refundableNow(money, payment));
    }
    if (max === 0) return "nothing_to_refund" as const;
    if (refund.amount > max) return "too_much_back" as const;
    if (wholeOnly && refund.amount !== max) return "whole_only" as const;
    return addRefunds(req.scope, orderId, [
      {
        amount: refund.amount,
        reason: refundReason(money, refund.amount),
        payment_id: refund.way === "paymob" ? refund.paymentId : null,
        created_by: req.auth_context.actor_id,
      },
    ]);
  });
  if (typeof added === "string") {
    refuse(res, added);
    return;
  }
  await sendRefunds(req.scope, orderId, added);
  res
    .status(201)
    .json(
      await casamiaPanel(
        req.scope,
        (await readOrder(req.scope, orderId)) as OrderRecord,
        askedBy(req).role,
      ),
    );
}
