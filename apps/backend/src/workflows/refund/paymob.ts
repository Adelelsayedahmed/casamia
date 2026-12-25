// What Paymob says of the refunds the team made (feature 004 phase 4, contracts/paymob.md, SC-007):
// its notice, or its answer when the job asks about a refund still on its way.
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { underOrderLock } from "../../lib/order-lock";
import { type PaidOrder, type PaymentEntry, readOrderPayments } from "../../lib/order-payments";
import { byPaymobRefund, onlinePaid } from "../../lib/order-refunds";
import { paymobNow } from "../../lib/paymob-now";
import { type Attempt, attemptOf } from "../../modules/paymob/attempt";
import type { PaymobClient, PaymobTransaction } from "../../modules/paymob/client";
import { refundOutcome, refundsIn, showsRefunded } from "../../modules/paymob/transaction";
import { refundFailed, refundMade, refundOf, refundService } from ".";

/** What became of a notice about a refund. */
export type RefundHandled = "refund_sent" | "refund_failed" | "already" | "waiting" | "ignored";

/** A refund still on its way is asked about from here on, as attempts to pay are. */
const ASK_AFTER_MS = 2 * 60_000;
/** Paymob knowing nothing of a refund by then, it was never made. */
const GIVE_UP_MS = 60 * 60_000;
const NO_RECORD = "Paymob has no record of this refund";
/** Paymob had it, or made others on its payment, but its answer lists none: nothing can be told. */
const UNSURE =
  "Paymob does not say whether it made this refund: look for it in Paymob's dashboard before trying again";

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
    // Only the try Paymob gave this number to: a refusal said again is not about a later one.
    const refused = byPaymobRefund(order, refund.refundId);
    if (refused === undefined) return "ignored";
    const { failure } = refund;
    const changed = await refundFailed(container, orderId, refused.id, { failure, tellTeam: true });
    return changed ? "refund_failed" : "already";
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
  const row = refundOf(order, refundId);
  // Made on a payment that came through Paymob, whose attempt is on it.
  const { entry } = onlinePaid(order).find(({ id }) => id === row.payment_id) as {
    entry: PaymentEntry;
  };
  const { reference } = entry.online as { reference: number };
  const { data } = order.payment_collections
    .flatMap((collection) => collection.payments)
    .find(({ id }) => id === row.payment_id) as { data: unknown };
  const { intention_order_id } = attemptOf(data) as Attempt;
  const answer = await client.inquire(intention_order_id);
  const listed = refundsIn(answer, intention_order_id).filter((r) => r.parentId === reference);
  // Known by its number; without one yet, one of the same amount that is no other refund's.
  const its = listed.filter((refund) =>
    row.paymob_refund_id === null
      ? refund.amount === row.amount && byPaymobRefund(order, refund.refundId) === undefined
      : String(refund.refundId) === row.paymob_refund_id,
  );
  /** Under the order's lock, and only if nothing settled or tried it again since it was read. */
  const settle = (done: () => Promise<boolean>) =>
    underOrderLock(container, orderId, async () => {
      const now = refundOf((await readOrderPayments(container, orderId)).order, refundId);
      if (now.updated_at === row.updated_at) await done();
    });
  const sent = (paymobRefundId: number | null) =>
    settle(() =>
      refundMade(container, orderId, {
        refundId,
        paymentId: entry.paymentId,
        amount: row.amount,
        paymobRefundId,
      }),
    );
  const made = its.find(({ outcome }) => outcome === "succeeded");
  if (made !== undefined) {
    await sent(made.refundId);
    return;
  }
  if (its.some(({ outcome }) => outcome === "pending")) return;
  // Without its number, one Paymob refused may be an earlier try, so nothing is given up on before
  // its time.
  const refused = its.at(-1)?.failure;
  const sure = refused !== undefined && row.paymob_refund_id !== null;
  if (!sure && Date.now() - Date.parse(row.updated_at) < GIVE_UP_MS) return;
  const others = order.order_refunds.some(
    ({ status, payment_id }) => status === "sent" && payment_id === row.payment_id,
  );
  // Paymob's answer may leave refunds out and only mark their payment.
  if (listed.length === 0 && !others && showsRefunded(answer, reference)) {
    await sent(null);
    return;
  }
  const unsure = row.paymob_refund_id !== null || (listed.length === 0 && others);
  const failure = refused ?? (unsure ? UNSURE : NO_RECORD);
  await settle(() => refundFailed(container, orderId, refundId, { failure, tellTeam: true }));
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
