// What Paymob says of the refunds the team made (feature 004 phase 4, contracts/paymob.md, SC-007):
// its notice, or its answer when the job asks about a refund still on its way.
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { underOrderLock } from "../../lib/order-lock";
import { type PaidOrder, readOrderPayments } from "../../lib/order-payments";
import { byPaymobRefund, onlinePaid } from "../../lib/order-refunds";
import { paymobNow } from "../../lib/paymob-now";
import { type Attempt, attemptOf } from "../../modules/paymob/attempt";
import type { PaymobClient, PaymobTransaction } from "../../modules/paymob/client";
import { type RefundOutcome, refundOutcome, transactionOf } from "../../modules/paymob/transaction";
import { refundFailed, refundMade, refundService, settleRefund } from ".";

/** What became of a notice about a refund. */
export type RefundHandled = "refund_sent" | "refund_failed" | "already" | "waiting" | "ignored";

/** Longer than the shop's own call to Paymob takes: until then, that call's answer settles it. */
const CALL_MS = 20_000;
/** A refund still on its way is asked about from here on, as attempts to pay are. */
const ASK_AFTER_MS = 2 * 60_000;
/** Paymob knowing nothing of a refund by then, it was never made. */
const GIVE_UP_MS = 60 * 60_000;

/** The order's payment made by this Paymob transaction. */
const paidBy = (order: PaidOrder, transactionId: number) =>
  onlinePaid(order).find(({ entry }) => entry.online?.reference === transactionId);

/**
 * A verified notice about a refund: made, ours is `sent` and the customer emailed; refused, ours is
 * `failed` and the team told. A refund of a payment on no order (sent back by itself, its bag
 * changed) is nobody's to record.
 */
export async function handleRefund(
  container: MedusaContainer,
  transaction: PaymobTransaction,
  session: { data: Record<string, unknown> | null; payment_collection_id: string },
): Promise<RefundHandled> {
  const attempt = attemptOf(session.data);
  const refund = attempt === null ? null : refundOutcome(transaction, attempt.intention_order_id);
  if (refund === null) return "ignored";
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "payment_collection",
    fields: ["order.id"],
    filters: { id: session.payment_collection_id },
  });
  const orderId = (data as unknown as [{ order?: { id: string } | null }])[0].order?.id;
  if (orderId === undefined) return "ignored";
  if (refund.outcome === "pending") return "waiting";
  return underOrderLock(container, orderId, async (): Promise<RefundHandled> => {
    const { order } = await readOrderPayments(container, orderId);
    const payment = paidBy(order, refund.parentId);
    if (payment === undefined) return "ignored";
    if (refund.outcome === "succeeded") {
      const made = await refundMade(container, orderId, {
        paymentId: payment.id,
        amount: refund.amount,
        paymobRefundId: refund.refundId,
      });
      return made ? "refund_sent" : "already";
    }
    const pending = order.order_refunds.find(
      (row) =>
        row.status === "pending" && row.payment_id === payment.id && row.amount === refund.amount,
    );
    if (pending === undefined) return "already";
    // Tried again a moment ago: this may be about the time before, and the call's answer is coming.
    if (Date.now() - Date.parse(pending.updated_at) < CALL_MS) return "waiting";
    await refundFailed(container, orderId, pending.id, refund.failure, { tellTeam: true });
    return "refund_failed";
  });
}

/** Asks Paymob about one refund on its way, and settles it if Paymob knows what became of it. */
async function askAboutRefund(
  container: MedusaContainer,
  client: PaymobClient,
  orderId: string,
  refundId: string,
): Promise<void> {
  const { order } = await readOrderPayments(container, orderId);
  const row = order.order_refunds.find(({ id }) => id === refundId);
  if (row?.status !== "pending") return;
  // Made on a payment that came through Paymob, whose attempt is on it.
  const payment = onlinePaid(order).find(({ id }) => id === row.payment_id) as {
    entry: { online: { reference: number } };
  };
  const { data } = order.payment_collections
    .flatMap((collection) => collection.payments)
    .find(({ id }) => id === row.payment_id) as { data: unknown };
  const { intention_order_id } = attemptOf(data) as Attempt;
  const refunds = (await client.inquire(intention_order_id))
    .map(transactionOf)
    .map((transaction) =>
      transaction === null ? null : refundOutcome(transaction, intention_order_id),
    )
    .filter((refund): refund is RefundOutcome => {
      if (refund === null || refund.parentId !== payment.entry.online.reference) return false;
      const known = byPaymobRefund(order, refund.refundId);
      return refund.amount === row.amount && (known === null || known === refundId);
    });
  const made = refunds.find(({ outcome }) => outcome === "succeeded");
  if (made !== undefined) {
    const answer = { status: "succeeded", refundId: made.refundId } as const;
    await settleRefund(container, orderId, refundId, answer, { tellTeam: true });
    return;
  }
  if (refunds.some(({ outcome }) => outcome === "pending")) return;
  // One Paymob refused may be an earlier try, so nothing is given up on before its time.
  if (Date.now() - Date.parse(row.updated_at) < GIVE_UP_MS) return;
  const failure = refunds.at(-1)?.failure ?? "Paymob has no record of this refund";
  await settleRefund(
    container,
    orderId,
    refundId,
    { status: "failed", failure },
    { tellTeam: true },
  );
}

/** Asks Paymob about every refund still on its way (the inquiry job, every 5 minutes). */
export async function askAboutRefunds(container: MedusaContainer): Promise<void> {
  const paymob = paymobNow();
  if (paymob === null) return;
  const waiting = await refundService(container).listOrderRefunds(
    { status: "pending", updated_at: { $lt: new Date(Date.now() - ASK_AFTER_MS) } },
    { select: ["id"], take: null },
  );
  if (waiting.length === 0) return;
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order_refund",
    fields: ["id", "order.id"],
    filters: { id: waiting.map(({ id }) => id) },
  });
  for (const { id, order } of data as unknown as { id: string; order?: { id: string } | null }[]) {
    // Written, but cut off before it was on its order: Paymob was never asked.
    if (!order) continue;
    try {
      await askAboutRefund(container, paymob.client, order.id, id);
    } catch (error) {
      container
        .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
        .warn(`paymob_refund_inquiry_failed refund ${id}: ${(error as Error).message}`);
    }
  }
}
