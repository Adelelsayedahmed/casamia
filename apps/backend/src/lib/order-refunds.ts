// The refunds on an order (feature 004 phase 4, FR-017 to FR-021, data-model.md D32, D35;
// contracts/money.md "Refunds"): what can still go back on each payment, which failed ones can be
// tried again, and the Medusa refunds that stand for one sent. The panel, the order's page, the
// emails and the workflows all read them here. Without the shop's texts, as order-payments.ts.
// Money code: 100% coverage (constitution V).
import { type OnlinePaid, type OrderMoney, refundableNow, refundOnCancelling } from "./order-money";
import {
  type OrderPaymentLine,
  type OrderRefundRecord,
  type PaidOrder,
  type PaymentEntry,
  paymentsOf,
  type RefundRecord,
} from "./order-payments";

const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);

/** A Medusa refund, with the payment it is on. */
export interface MirroredRefund extends RefundRecord {
  paymentId: string;
}

/**
 * The order's refunds, oldest first; of those made together, on cancelling, the ones through Paymob
 * before the bank transfer.
 */
export const refundsInOrder = (order: PaidOrder): OrderRefundRecord[] =>
  [...order.order_refunds].sort(
    (a, b) =>
      a.created_at.localeCompare(b.created_at) ||
      b.way.localeCompare(a.way) ||
      a.id.localeCompare(b.id),
  );

const medusaRefunds = (order: PaidOrder): MirroredRefund[] =>
  order.payment_collections
    .flatMap((collection) => collection.payments)
    .flatMap((payment) => payment.refunds.map((refund) => ({ ...refund, paymentId: payment.id })));

/** The Medusa refunds that stand for this one (D35 `Refund.metadata.order_refund_id`). */
export const mirrorsOf = (order: PaidOrder, refundId: string): MirroredRefund[] =>
  medusaRefunds(order).filter((refund) => refund.metadata?.order_refund_id === refundId);

/** The refund Paymob gave this number to, if the order has it. */
export const byPaymobRefund = (
  order: PaidOrder,
  paymobRefundId: number,
): OrderRefundRecord | undefined =>
  order.order_refunds.find((refund) => refund.paymob_refund_id === String(paymobRefundId));

/**
 * Whether the money moved since the team saw it (contracts/admin-api.md `Seen`): what went back or
 * is on its way, and what is owed back. A second press, or a second person, is then told so, and the
 * same money never goes back twice.
 */
export const movedSince = (
  money: OrderMoney,
  seen: { goneBack: number; owedBack: number },
): boolean => goneBack(money) !== seen.goneBack || money.owedBack !== seen.owedBack;

/** What went back on the order, or is on its way. */
export const goneBack = (money: OrderMoney): number => money.refunded + money.held;

/** What Medusa has as gone back on a payment. */
const goneFrom = (order: PaidOrder, paymentId: string): number =>
  sum(
    medusaRefunds(order)
      .filter((refund) => refund.paymentId === paymentId)
      .map((refund) => refund.amount),
  );

/** What already went back on a payment, or is on its way back through Paymob. */
function backOn(order: PaidOrder, paymentId: string): number {
  const going = order.order_refunds.filter(
    (refund) => refund.status === "pending" && refund.payment_id === paymentId,
  );
  return goneFrom(order, paymentId) + sum(going.map((refund) => refund.amount));
}

/** The payments made online, newest first, with what already went back on each. */
export function onlinePaid(order: PaidOrder): (OnlinePaid & { entry: PaymentEntry })[] {
  return paymentsOf(order)
    .reverse()
    .flatMap((entry) =>
      entry.online === null
        ? []
        : [
            {
              id: entry.paymentId,
              amount: entry.amount,
              back: backOn(order, entry.paymentId),
              method: entry.online.method,
              entry,
            },
          ],
    );
}

/**
 * Which payments a bank transfer of this amount stands on in Medusa (research R10): the ones taken
 * by hand first, then the ones made online, each newest first, up to what is left on each.
 */
export function transferShares(
  order: PaidOrder,
  amount: number,
): { paymentId: string; amount: number }[] {
  const newest = paymentsOf(order).reverse();
  let left = amount;
  return [
    ...newest.filter((entry) => entry.online === null),
    ...newest.filter((entry) => entry.online !== null),
  ].flatMap(({ paymentId, amount: paid }) => {
    const share = Math.min(left, paid - backOn(order, paymentId));
    left -= share;
    return share > 0 ? [{ paymentId, amount: share }] : [];
  });
}

/**
 * The Medusa refunds still to be written for a refund sent, if any: a bank transfer's shares, or
 * all of one through Paymob on its own payment, never more than Medusa has left on it.
 */
export function sharesToWrite(
  order: PaidOrder,
  refund: OrderRefundRecord,
): { paymentId: string; amount: number }[] {
  const written = sum(mirrorsOf(order, refund.id).map(({ amount }) => amount));
  const left = refund.amount - written;
  if (refund.payment_id === null) return transferShares(order, left);
  // A refund through Paymob is made on a payment of the order.
  const { paymentId, amount: paid } = paymentsOf(order).find(
    (entry) => entry.paymentId === refund.payment_id,
  ) as PaymentEntry;
  const amount = Math.min(left, paid - goneFrom(order, paymentId));
  return amount > 0 ? [{ paymentId, amount }] : [];
}

/** What goes back on cancelling with this much kept, and how (contracts/money.md). */
export const splitOnCancelling = (order: PaidOrder, money: OrderMoney, kept: number) =>
  refundOnCancelling({ net: money.net - money.held, kept, online: onlinePaid(order) });

/**
 * The failed refunds still to be settled, newest first: money owed back stays owed until it goes
 * back some way, so one whose money has gone back since (by bank transfer, say) is over; money
 * given back can be tried again while its payment still has it. Each can be tried again, and the
 * customer's page shows it as on its way (spec, Edge cases).
 */
export function openFailures(order: PaidOrder, money: OrderMoney): OrderRefundRecord[] {
  let owed = money.owedBack;
  const online = onlinePaid(order);
  return refundsInOrder(order)
    .filter((refund) => refund.status === "failed")
    .reverse()
    .filter((refund) => {
      // Only a refund through Paymob fails, so its payment is one of these.
      const payment = online.find(({ id }) => id === refund.payment_id) as OnlinePaid;
      // On an order cancelled since, money given back is owed like the rest.
      const givenBack = refund.reason === "given_back" && !money.cancelled;
      if (givenBack && money.owedBack > 0) return false;
      if (refund.amount > refundableNow(money, payment).max) return false;
      if (givenBack) return true;
      if (refund.amount > owed) return false;
      owed -= refund.amount;
      return true;
    });
}

/** One refund on an order, as its page shows it (contracts/store-api.md `OrderPayment`). */
export interface OrderRefundLine {
  way: "paymob" | "bank_transfer";
  /** What the money goes back to, for one through Paymob; null for a bank transfer. */
  online: OrderPaymentLine["online"];
  amount: number;
  /** One Paymob did not make is still on its way for the customer: the team is on it. */
  status: "to_send" | "pending" | "sent";
  /** When it was sent, or made while it is on its way. */
  at: string;
}

/** The order's refunds as its customer sees them, oldest first. */
export function refundLines(order: PaidOrder, money: OrderMoney): OrderRefundLine[] {
  const open = openFailures(order, money);
  const online = onlinePaid(order);
  return refundsInOrder(order)
    .filter((refund) => refund.status !== "failed" || open.includes(refund))
    .map((refund) => {
      const on = online.find(({ id }) => id === refund.payment_id)?.entry.online;
      return {
        way: refund.way,
        online: on ? { method: on.method, cardLast4: on.cardLast4 } : null,
        amount: refund.amount,
        status: refund.status === "failed" ? "pending" : refund.status,
        at: refund.sent_at ?? refund.created_at,
      };
    });
}

/**
 * Whether a payment recorded by mistake can still be removed: not once money of it went back, nor
 * while refunds on their way need it.
 */
export const removable = (order: PaidOrder, money: OrderMoney, entry: PaymentEntry): boolean =>
  backOn(order, entry.paymentId) === 0 && money.net - entry.amount >= money.held;
