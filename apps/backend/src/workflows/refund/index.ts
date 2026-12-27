// The refunds the team makes on an order (feature 004 phase 4, FR-018 to FR-021, data-model.md D32,
// D35, research R10). A refund is written on the order first, on its way, so its money can't go back
// twice; then Paymob is asked, with nothing locked meanwhile; then its answer, its notice or the job
// settles it. Only when the money went back is Medusa's own refund written, on the payment it came
// from, so Medusa's order page counts it. Medusa's refund workflow is not used: it would add a
// credit line that lowers the order's total, which contracts/money.md already works out. Each step
// can be done again and does only what is missing, so a refund cut off half way is finished.
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { type RefundRow, refundReason } from "../../lib/order-money";
import { underOrderLock } from "../../lib/order-lock";
import {
  moneyOf,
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

/** Emitted when Paymob made a refund the order was not waiting for (contracts/emails.md). */
export const REFUND_UNEXPECTED = "casamia.refund.unexpected";

/** Who made a refund nobody asked for here, in `created_by`: no team member's id. */
const BY_PAYMOB = "paymob";

export interface NewRefund {
  amount: number;
  reason: RefundRow["reason"];
  /** The Paymob payment it goes back on; null for a bank transfer. */
  payment_id: string | null;
  /** Paymob's own number for it, when it is known already. */
  paymob_refund_id?: string;
  /** The return it pays back (feature 005, D42). */
  return_id?: string;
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
  try {
    await container.resolve(ContainerRegistrationKeys.LINK).create(linksOf(orderId, ids));
  } catch (error) {
    // Never left without their order, on their way for ever.
    await refundService(container).deleteOrderRefunds(ids);
    throw error;
  }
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
export const refundOf = (order: PaidOrder, id: string) =>
  order.order_refunds.find((refund) => refund.id === id) as OrderRefundRecord;

/** Keeps Paymob's own number for a refund: its notices are matched by it. */
async function numberRefund(
  container: MedusaContainer,
  refund: OrderRefundRecord,
  paymobRefundId: number,
): Promise<void> {
  await refundService(container).updateOrderRefunds({
    id: refund.id,
    paymob_refund_id: String(paymobRefundId),
  });
}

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
  by: string,
): Promise<void> {
  const payments = container.resolve(Modules.PAYMENT);
  for (const { paymentId, amount } of sharesToWrite(order, refund)) {
    await payments.refundPayment({
      payment_id: paymentId,
      amount,
      created_by: by,
      metadata: { order_refund_id: refund.id },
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
    ...(refund.payment_id === null ? { sent_by: by } : {}),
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
  const refund = refundOf(order, refundId);
  await recordSent(container, orderId, order, refund, by);
}

/** A refund Paymob made on a payment of the order. */
export interface MadeRefund {
  paymentId: string;
  amount: number;
  /** Paymob's own number for it; null when Paymob only shows the payment of ours as refunded. */
  paymobRefundId: number | null;
  /** Our refund it was asked for, when known: always without Paymob's number. */
  refundId?: string;
}

/**
 * Which of the order's refunds Paymob made: the one with its number, else one of the same amount on
 * the same payment that has none yet: the one asked for, one on its way, one given up on, or one
 * Paymob only showed as made before.
 */
function madeOf(order: PaidOrder, made: MadeRefund): OrderRefundRecord | undefined {
  if (made.paymobRefundId === null) return refundOf(order, made.refundId as string);
  const own = byPaymobRefund(order, made.paymobRefundId);
  if (own !== undefined) return own;
  const unnumbered = order.order_refunds.filter(
    (refund) =>
      refund.paymob_refund_id === null &&
      refund.payment_id === made.paymentId &&
      refund.amount === made.amount,
  );
  return (
    unnumbered.find(({ id, status }) => id === made.refundId && status !== "sent") ??
    unnumbered.find(({ status }) => status === "pending") ??
    unnumbered.find(({ status }) => status === "failed") ??
    unnumbered[0]
  );
}

/**
 * Paymob made a refund: the one of ours it was is `sent`, once, however often Paymob says it. One
 * the order was not waiting for (given up on, or made in Paymob's own dashboard, which is then
 * written on the order) is told to the team: the money may have gone back twice. The caller holds
 * the order's lock. False when nothing changed.
 */
export async function refundMade(
  container: MedusaContainer,
  orderId: string,
  made: MadeRefund,
): Promise<boolean> {
  const { order, total } = await readOrderPayments(container, orderId);
  let refund = madeOf(order, made);
  const expected = refund?.status === "pending" && refund.created_by !== BY_PAYMOB;
  if (refund === undefined) {
    const { paymentId, amount, paymobRefundId } = made;
    const [added] = (await addRefunds(container, orderId, [
      {
        amount,
        reason: refundReason(moneyOf(order, total), amount),
        payment_id: paymentId,
        // Our own are asked for with their id, so this one is known by its number.
        paymob_refund_id: String(paymobRefundId),
        created_by: BY_PAYMOB,
      },
    ])) as [AddedRefund];
    refund = refundOf((await readOrderPayments(container, orderId)).order, added.id);
  }
  // Its number first: whatever is cut off after this, the next word about it finds the same one.
  if (made.paymobRefundId !== null && refund.paymob_refund_id === null) {
    await numberRefund(container, refund, made.paymobRefundId);
  }
  if (refund.status === "sent") return false;
  if (!expected) {
    container
      .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
      .warn(
        `paymob_refund_unexpected refund ${String(made.paymobRefundId)}: order ${orderId} was not waiting for it`,
      );
    await container.resolve(Modules.EVENT_BUS).emit({
      name: REFUND_UNEXPECTED,
      data: { id: orderId, refund_id: refund.id },
    });
  }
  await recordSent(container, orderId, order, refund, refund.created_by);
  return true;
}

export interface Failed {
  /** Paymob's reason, or why the shop gave it up. */
  failure: string;
  /** Heard of later than the team's own click, which shows it on the panel. */
  tellTeam: boolean;
}

/**
 * Paymob did not make the refund: it is `failed`, with Paymob's reason, and can be tried again.
 * Money owed back again is told to the team (FR-012). The caller holds the order's lock. False when
 * nothing changed.
 */
export async function refundFailed(
  container: MedusaContainer,
  orderId: string,
  refundId: string,
  { failure, tellTeam }: Failed,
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

/** Paymob's answer to the team's own click, settled under the order's lock. */
async function settleRefund(
  container: MedusaContainer,
  orderId: string,
  refundId: string,
  answer: RefundAnswer,
): Promise<void> {
  await underOrderLock(container, orderId, async () => {
    if (answer.status === "failed") {
      const { failure } = answer;
      await refundFailed(container, orderId, refundId, { failure, tellTeam: false });
      return;
    }
    const refund = refundOf((await readOrderPayments(container, orderId)).order, refundId);
    if (answer.status === "pending") {
      // Still working on it: its notice, or the job, settles it by its number.
      if (answer.refundId !== null && refund.status === "pending") {
        await numberRefund(container, refund, answer.refundId);
      }
      return;
    }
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
  await settleRefund(container, orderId, refundId, answer);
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
