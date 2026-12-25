// The refunds the team makes on an order (feature 004 phase 4, FR-018 to FR-021, data-model.md D32,
// D35, research R10). A refund is written on the order first, on its way, so its money can't go back
// twice; then Paymob is asked, with nothing locked meanwhile; then its answer, its notice or the job
// settles it. Only when the money went back is Medusa's own refund written, on the payment it came
// from, so Medusa's order page counts it. Medusa's refund workflow is not used: it would add a
// credit line that lowers the order's total, which contracts/money.md already works out. Each step
// can be done again and does only what is missing, so a refund cut off half way is finished.
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import type { RefundRow } from "../../lib/order-money";
import { underOrderLock } from "../../lib/order-lock";
import {
  type OrderRefundRecord,
  type PaidOrder,
  paymentsOf,
  readOrderPayments,
} from "../../lib/order-payments";
import { byPaymobRefund, mirrorsOf, sharesToWrite } from "../../lib/order-refunds";
import { paymobNow } from "../../lib/paymob-now";
import { ORDER_REFUND_MODULE } from "../../modules/order-refund";
import type OrderRefundModuleService from "../../modules/order-refund/service";
import type { RefundAnswer } from "../../modules/paymob/client";
import { REFUND_KEY } from "../../modules/paymob/refund-key";
import { OWED_BACK, readOrderMoney } from "../pay-online/confirm";

/** Emitted when a refund's money is on its way to the customer (contracts/emails.md). */
export const REFUND_SENT = "casamia.refund.sent";

export interface NewRefund {
  amount: number;
  reason: RefundRow["reason"];
  /** The Paymob payment it goes back on; null for a bank transfer. */
  payment_id: string | null;
  /** The team member who makes it (their user id). */
  created_by: string;
}

/** A refund written on the order. */
export type AddedRefund = Pick<OrderRefundRecord, "id" | "way">;

export const refundService = (container: MedusaContainer) =>
  container.resolve<OrderRefundModuleService>(ORDER_REFUND_MODULE);

const linksOf = (orderId: string, ids: string[]) =>
  ids.map((order_refund_id) => ({
    [Modules.ORDER]: { order_id: orderId },
    [ORDER_REFUND_MODULE]: { order_refund_id },
  }));

/**
 * Writes refunds on the order: through Paymob on their way, a bank transfer still to be made. The
 * caller holds the order's lock and has checked the amounts.
 */
export async function addRefunds(
  container: MedusaContainer,
  orderId: string,
  refunds: readonly NewRefund[],
): Promise<AddedRefund[]> {
  const made = await refundService(container).createOrderRefunds(
    refunds.map((refund) => ({
      ...refund,
      way: refund.payment_id === null ? ("bank_transfer" as const) : ("paymob" as const),
      status: refund.payment_id === null ? ("to_send" as const) : ("pending" as const),
    })),
  );
  const added = made.map(({ id, way }) => ({ id, way }));
  const ids = added.map(({ id }) => id);
  await container.resolve(ContainerRegistrationKeys.LINK).create(linksOf(orderId, ids));
  return added;
}

/** Takes refunds just written off the order again: what they were written for did not happen. */
export async function dropRefunds(
  container: MedusaContainer,
  orderId: string,
  ids: string[],
): Promise<void> {
  await container.resolve(ContainerRegistrationKeys.LINK).dismiss(linksOf(orderId, ids));
  await refundService(container).deleteOrderRefunds(ids);
}

/** The order's refund with this id: the caller has just read or written it. */
const refundOf = (order: PaidOrder, id: string) =>
  order.order_refunds.find((refund) => refund.id === id) as OrderRefundRecord;

/**
 * The refund's money is on its way: Medusa's refunds are written on the payments it came from, the
 * customer is emailed once, and the refund is `sent`, which is written last. The caller holds the
 * order's lock.
 */
async function recordSent(
  container: MedusaContainer,
  orderId: string,
  order: PaidOrder,
  refund: OrderRefundRecord,
  sent: { by: string; paymobRefundId?: number },
): Promise<void> {
  const payments = container.resolve(Modules.PAYMENT);
  for (const { paymentId, amount } of sharesToWrite(order, refund)) {
    await payments.refundPayment({
      payment_id: paymentId,
      amount,
      created_by: sent.by,
      metadata: {
        order_refund_id: refund.id,
        ...(sent.paymobRefundId === undefined ? {} : { paymob_refund_id: sent.paymobRefundId }),
      },
      idempotency_key: `${REFUND_KEY}${refund.id}:${paymentId}`,
    });
  }
  // Counted on Medusa's own order page, as its own workflows do.
  const { order: now } = await readOrderPayments(container, orderId);
  const orders = container.resolve(Modules.ORDER);
  for (const mirror of mirrorsOf(now, refund.id)) {
    const transaction = { order_id: orderId, reference: "refund", reference_id: mirror.id };
    const counted = await orders.listOrderTransactions(transaction, { select: ["id"] });
    if (counted.length > 0) continue;
    await orders.addOrderTransactions({
      ...transaction,
      amount: -mirror.amount,
      currency_code: "egp",
    });
  }
  await container.resolve(Modules.EVENT_BUS).emit({
    name: REFUND_SENT,
    data: { id: orderId, refund_id: refund.id },
  });
  await refundService(container).updateOrderRefunds({
    id: refund.id,
    status: "sent",
    failure: null,
    sent_at: new Date(),
    ...(refund.payment_id === null ? { sent_by: sent.by } : {}),
  });
}

/** The team made the bank transfer (FR-019). The caller holds the order's lock. */
export async function transferSent(
  container: MedusaContainer,
  orderId: string,
  refundId: string,
  by: string,
): Promise<void> {
  const { order } = await readOrderPayments(container, orderId);
  await recordSent(container, orderId, order, refundOf(order, refundId), { by });
}

/** A refund Paymob made on a payment of the order. */
export interface MadeRefund {
  paymentId: string;
  amount: number;
  /** Paymob's own number for it. */
  paymobRefundId: number;
  /** Our refund it was asked for, when known. */
  refundId?: string;
}

/**
 * Paymob made a refund: the one of ours it was is `sent`, once, however often Paymob says it. Ours
 * is the one asked for, else one of the same amount on the same payment: still on its way, or given
 * up on (Paymob's word wins). One the order knows nothing of is logged for the team. The caller
 * holds the order's lock. False when nothing changed.
 */
export async function refundMade(
  container: MedusaContainer,
  orderId: string,
  made: MadeRefund,
): Promise<boolean> {
  const { order } = await readOrderPayments(container, orderId);
  const known = byPaymobRefund(order, made.paymobRefundId);
  const open = order.order_refunds.filter(
    (refund) =>
      refund.status !== "sent" &&
      refund.payment_id === made.paymentId &&
      refund.amount === made.amount,
  );
  const refund =
    known === null
      ? (open.find(({ id }) => id === made.refundId) ??
        open.find(({ status }) => status === "pending") ??
        open[0])
      : // Cut off half way before: finished now.
        open.find(({ id }) => id === known);
  if (refund === undefined) {
    if (known === null) {
      container
        .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
        .warn(
          `paymob_refund_unknown refund ${String(made.paymobRefundId)}: order ${orderId} shows no refund waiting for it`,
        );
    }
    return false;
  }
  await recordSent(container, orderId, order, refund, {
    by: refund.created_by,
    paymobRefundId: made.paymobRefundId,
  });
  return true;
}

/**
 * Paymob did not make the refund: it is `failed`, with Paymob's reason, and can be tried again.
 * Heard of later than the team's own click, money owed back again is told to the team (FR-012). The
 * caller holds the order's lock. False when nothing changed.
 */
export async function refundFailed(
  container: MedusaContainer,
  orderId: string,
  refundId: string,
  failure: string,
  { tellTeam }: { tellTeam: boolean },
): Promise<boolean> {
  const { order } = await readOrderPayments(container, orderId);
  const refund = refundOf(order, refundId);
  if (refund.status !== "pending") return false;
  await refundService(container).updateOrderRefunds({ id: refundId, status: "failed", failure });
  if (!tellTeam) return true;
  const { owedBack } = await readOrderMoney(container, orderId);
  if (owedBack > 0) {
    await container.resolve(Modules.EVENT_BUS).emit({
      name: OWED_BACK,
      // Once for each time it was tried.
      data: { id: orderId, amount: owedBack, transaction_id: `${refundId}:${refund.updated_at}` },
    });
  }
  return true;
}

/** What Paymob answered about one of our refunds, settled under the order's lock. */
export async function settleRefund(
  container: MedusaContainer,
  orderId: string,
  refundId: string,
  answer: RefundAnswer,
  { tellTeam }: { tellTeam: boolean },
): Promise<void> {
  // Still working on it: its notice, or the job, settles it.
  if (answer.status === "pending") return;
  await underOrderLock(container, orderId, async () => {
    if (answer.status === "failed") {
      await refundFailed(container, orderId, refundId, answer.failure, { tellTeam });
      return;
    }
    const { order } = await readOrderPayments(container, orderId);
    const refund = refundOf(order, refundId);
    await refundMade(container, orderId, {
      refundId,
      paymentId: refund.payment_id as string,
      amount: refund.amount,
      paymobRefundId: answer.refundId,
    });
  });
}

/** Asks Paymob to send one refund back to the card or wallet it came from, and settles its answer. */
async function sendThroughPaymob(
  container: MedusaContainer,
  orderId: string,
  refundId: string,
): Promise<void> {
  const { order } = await readOrderPayments(container, orderId);
  const refund = refundOf(order, refundId);
  // Made on a payment that came through Paymob.
  const { online } = paymentsOf(order).find((entry) => entry.paymentId === refund.payment_id) as {
    online: { reference: number };
  };
  const paymob = paymobNow();
  const answer: RefundAnswer =
    paymob === null
      ? { status: "failed", failure: "Paying online is off: Paymob's keys are not set" }
      : await paymob.client.refund(online.reference, refund.amount);
  await settleRefund(container, orderId, refundId, answer, { tellTeam: false });
}

/**
 * Sends the refunds just written on the order back through Paymob, one by one; the team makes a
 * bank transfer itself. The caller holds no lock, as Paymob may take 15 seconds for each. One the shop could not settle (its
 * database stopped) stays on its way, and Paymob's notice or the job settles it.
 */
export async function sendRefunds(
  container: MedusaContainer,
  orderId: string,
  refunds: readonly AddedRefund[],
): Promise<void> {
  for (const { id } of refunds.filter(({ way }) => way === "paymob")) {
    try {
      await sendThroughPaymob(container, orderId, id);
    } catch (error) {
      container
        .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
        .error(`paymob_refund_not_settled refund ${id}: ${(error as Error).message}`);
    }
  }
}
