// Cancelling an order, by "Accept and cancel" or the panel's "Cancel order" (feature 004 phase 4,
// contracts/admin-api.md "Cancelling a paid order", FR-017): with money paid on it, the team says
// what Casamia keeps and the rest goes back, which only the Owner does (feature 005, FR-016); with
// nothing paid, it is 003's cancel, Medusa's own. Only an order whose production started keeps anything
// (feature 005, FR-007).
import type { MedusaContainer } from "@medusajs/framework/types";
import { z } from "@medusajs/framework/zod";
import { POUNDS } from "../api/admin/coupon-codes/validators";
import { cancelUnpaidOrderWorkflow } from "../workflows/cancel-order";
import { cancelPaidOrderWorkflow } from "../workflows/cancel-paid-order";
import type { AddedRefund } from "../workflows/refund";
import type { Role } from "./access";
import type { Refusal } from "./bag-answers";
import { keptAllowed } from "./order-money";
import { moneyOf } from "./order-payments";
import { productionStarted } from "./order-progress";
import { splitOnCancelling } from "./order-refunds";
import { type OrderRecord, orderTotals, stageOf } from "./order-view";

/** What Casamia keeps of the money paid, whole pounds; left out means nothing. */
export const CancelBody = z.object({ kept: POUNDS.min(0).optional() }).strict();

/**
 * Cancels a placed order the caller has just read under its lock. Answers the refunds made, which
 * the caller sends once the lock is free, or why it can't be cancelled so.
 */
export async function cancelPlaced(
  container: MedusaContainer,
  order: OrderRecord,
  { kept, by, role }: { kept: number | undefined; by: string; role: Role },
): Promise<Refusal | { refunds: AddedRefund[] }> {
  const { total } = orderTotals(order);
  const money = moneyOf(order, total);
  if (money.net === 0) {
    if (kept !== undefined) return "invalid";
    await cancelUnpaidOrderWorkflow(container).run({
      input: { order_id: order.id, canceled_by: by, from: stageOf(order) },
    });
    return { refunds: [] };
  }
  // The customer may have paid since the panel was opened, so it is asked here, under the lock.
  if (role !== "owner") return "not_your_role";
  const keeps = kept ?? 0;
  if (keeps > keptAllowed({ total, money, productionStarted: productionStarted(order) })) {
    return "too_much_kept";
  }
  const { paymob, bankTransfer } = splitOnCancelling(order, money, keeps);
  const back = [
    ...paymob.map(({ id, amount }) => ({ amount, payment_id: id })),
    ...(bankTransfer === 0 ? [] : [{ amount: bankTransfer, payment_id: null }]),
  ];
  const { result } = await cancelPaidOrderWorkflow(container).run({
    input: {
      order_id: order.id,
      canceled_by: by,
      from: stageOf(order),
      kept: keeps,
      refunds: back.map((refund) => ({ ...refund, reason: "cancelled", created_by: by })),
    },
  });
  return { refunds: result };
}
