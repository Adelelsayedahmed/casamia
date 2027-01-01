// The money on an order (feature 004, specs/004-paymob-payments/contracts/money.md, research R8).
// Pure: the order view, the panel and the workflows give it what the order holds and show what it
// answers. Amounts are whole Egyptian pounds. Money code: 100% coverage (constitution V).
import { roundFraction } from "./money";

/** A refund the team sends (D32 `order_refund`): only `sent` ones count as refunded. */
export interface RefundRow {
  amount: number;
  /** `returned`: made by settling a return, which lowered what the order costs itself. */
  reason: "cancelled" | "overpaid" | "given_back" | "returned";
  status: "to_send" | "pending" | "sent" | "failed";
}

export interface OrderMoneyInput {
  /** The order's total. */
  total: number;
  cancelled: boolean;
  /** `Order.metadata.cancel_kept` (D35): what a cancelled order keeps; null when none was set. */
  kept: number | null;
  /** Every capture over every payment collection of the order (D30). */
  captures: number[];
  /** Medusa refunds marked `Refund.metadata.removed` (D35): recorded payments removed by mistake. */
  removed: number[];
  /** The order's `order_refund` rows (D32), once they exist. */
  refunds: RefundRow[];
  /** What the Owner settled for each return (feature 005, D42 `return_request.amount`). */
  returned: number[];
}

/** What a cancelled order keeps, from its metadata (D35 `cancel_kept`); null when none was set. */
export function keptOf(metadata: Record<string, unknown> | null): number | null {
  const kept = metadata?.cancel_kept;
  return typeof kept === "number" ? kept : null;
}

export interface OrderMoney {
  cancelled: boolean;
  paid: number;
  refunded: number;
  costs: number;
  /** Refunds on their way back: `to_send` or `pending`. */
  held: number;
  net: number;
  stillToPay: number;
  /** Above 0, the order is flagged for the team (FR-012). */
  owedBack: number;
  paidInFull: boolean;
}

/** The ways Paymob takes money (contracts/store-api.md `OrderPayment`). */
export type OnlineMethod = "card" | "apple_pay" | "wallet" | "valu" | "souhoola" | "seven";

export const DEFAULT_SHARE_PERCENT = 30;
export const KEPT_CAP_PERCENT = 30n;

function whole(value: number, what: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${what} must be a whole number of pounds from 0 (got ${String(value)})`);
  }
  return value;
}

const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);

/**
 * contracts/money.md "Amounts", rules 1 to 8; rule 9 holds by construction. A return settled lowers
 * what the order costs (feature 005): first what is still to pay, then what is owed back.
 */
export function orderMoney(input: OrderMoneyInput): OrderMoney {
  const total = whole(input.total, "The order's total");
  const captures = input.captures.map((amount) => whole(amount, "A capture"));
  const removed = input.removed.map((amount) => whole(amount, "A removed payment"));
  const kept = input.kept === null ? 0 : whole(input.kept, "The amount kept");
  const refunds = input.refunds.map((row) => ({ ...row, amount: whole(row.amount, "A refund") }));
  const returned = sum(input.returned.map((amount) => whole(amount, "A return")));

  const paid = sum(captures) - sum(removed);
  const sentRows = refunds.filter((row) => row.status === "sent");
  const refunded = sum(sentRows.map((row) => row.amount));
  const givenBack = sum(
    sentRows.filter((row) => row.reason === "given_back").map((row) => row.amount),
  );
  // The total can be cut after money was given back; an order never costs less than nothing.
  const costs = input.cancelled ? kept : Math.max(total - givenBack - returned, 0);
  const held = sum(
    refunds
      .filter((row) => row.status === "to_send" || row.status === "pending")
      .map((row) => row.amount),
  );
  const net = paid - refunded;
  // Nothing is asked for on a cancelled order, even if more went back than should have.
  const stillToPay = input.cancelled ? 0 : Math.max(costs - net, 0);
  return {
    cancelled: input.cancelled,
    paid,
    refunded,
    costs,
    held,
    net,
    stillToPay,
    owedBack: Math.max(net - costs - held, 0),
    paidInFull: stillToPay === 0 && !input.cancelled,
  };
}

/**
 * An amount from Paymob (piasters) in pounds, or null when it doesn't divide by 100 or isn't a
 * whole amount from 0 (money example 20: refused as `paymob_mismatch`).
 */
export function poundsFromPiasters(amountCents: number): number | null {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0 || amountCents % 100 !== 0) return null;
  return amountCents / 100;
}

/**
 * contracts/money.md "The amount asked for": the share of the total, rounded half up, but never
 * more than is still to pay; null when nothing can be asked for. `sharePercent` is D34's
 * `payment_share_percent` (30 when not set).
 */
export function offeredAmount({
  total,
  money,
  sharePercent = null,
}: {
  total: number;
  money: OrderMoney;
  sharePercent?: number | null;
}): number | null {
  const share = sharePercent ?? DEFAULT_SHARE_PERCENT;
  if (!Number.isInteger(share) || share < 1 || share > 100) {
    throw new RangeError(
      `The share must be a whole percentage from 1 to 100 (got ${String(share)})`,
    );
  }
  if (money.cancelled || money.stillToPay === 0) return null;
  const offered = roundFraction(BigInt(whole(total, "The order's total")) * BigInt(share), 100n);
  return Math.min(offered, money.stillToPay);
}

/** What is left of the money paid once the refunds on their way have gone back too. */
const inHand = (money: OrderMoney) => Math.max(money.net - money.held, 0);

/**
 * contracts/money.md "Kept on cancellation": the most a cancelled order may keep, 30% of the
 * total rounded down, and never more than was paid less refunds, sent or on their way. Nothing while
 * its production never started (feature 005, FR-007), which an order all from stock never does.
 */
export function keptAllowed({
  total,
  money,
  productionStarted,
}: {
  total: number;
  money: OrderMoney;
  productionStarted: boolean;
}): number {
  if (!productionStarted) return 0;
  const cap = Number((BigInt(whole(total, "The order's total")) * KEPT_CAP_PERCENT) / 100n);
  return Math.min(cap, inHand(money));
}

/**
 * contracts/money.md "Refunds": the most that can still go back through Paymob on an online
 * payment; a seven payment goes back whole or not at all.
 */
export function refundableOnline({
  amount,
  back,
  method,
}: {
  amount: number;
  /** What was already refunded, or is on its way back, through Paymob on this payment. */
  back: number;
  method: OnlineMethod;
}): { max: number; wholeOnly: boolean } {
  if (method === "seven") return { max: back === 0 ? amount : 0, wholeOnly: true };
  return { max: Math.max(amount - back, 0), wholeOnly: false };
}

/** A payment made online, with what already went back on it, or is on its way back. */
export interface OnlinePaid {
  id: string;
  amount: number;
  back: number;
  method: OnlineMethod;
}

/**
 * contracts/money.md "Refunds": the most one refund through Paymob can send back on this payment
 * now. While money is owed back, a refund is of that money; on an order not cancelled with nothing
 * owed back, it is money given back, up to what is left of what was paid.
 */
export function refundableNow(
  money: OrderMoney,
  payment: OnlinePaid,
): { max: number; wholeOnly: boolean } {
  const { max, wholeOnly } = refundableOnline(payment);
  const cap = money.cancelled || money.owedBack > 0 ? money.owedBack : inHand(money);
  if (wholeOnly) return { max: max <= cap ? max : 0, wholeOnly };
  return { max: Math.min(max, cap), wholeOnly };
}

/**
 * contracts/money.md "Kept on cancellation": what goes back on cancelling, online money first
 * (`online` newest first, up to what can still go back on each), then the rest by bank transfer.
 * `net` is what was paid less refunds, sent or on their way.
 */
export function refundOnCancelling({
  net,
  kept,
  online,
}: {
  net: number;
  kept: number;
  online: OnlinePaid[];
}): { paymob: { id: string; amount: number }[]; bankTransfer: number } {
  if (kept > net) {
    throw new RangeError(
      `The amount kept (${String(kept)}) is more than was paid less refunds (${String(net)})`,
    );
  }
  let left = net - kept;
  const paymob: { id: string; amount: number }[] = [];
  for (const payment of online) {
    const { max, wholeOnly } = refundableOnline(payment);
    const amount = wholeOnly ? (max <= left ? max : 0) : Math.min(max, left);
    if (amount === 0) continue;
    paymob.push({ id: payment.id, amount });
    left -= amount;
  }
  return { paymob, bankTransfer: left };
}

/**
 * contracts/money.md (feature 005) "A return's amount", rule 6: what goes back once the Owner settles a
 * return at this amount, online money first, then by bank transfer. What was owed back before is not
 * the return's, and on an order not paid in full it first lowers what is still to pay.
 */
export function refundOnReturning({
  money,
  amount,
  online,
}: {
  money: Pick<OrderMoney, "costs" | "net" | "held" | "owedBack">;
  amount: number;
  online: OnlinePaid[];
}): { paymob: { id: string; amount: number }[]; bankTransfer: number } {
  if (whole(amount, "The return's amount") > money.costs) {
    throw new RangeError(
      `The return (${String(amount)}) is more than the order costs (${String(money.costs)})`,
    );
  }
  const net = Math.max(money.net - money.held - (money.costs - amount) - money.owedBack, 0);
  return refundOnCancelling({ net, kept: 0, online });
}

/**
 * contracts/money.md "Refunds": why this much is sent back. More than is owed back, which only
 * Paymob's own dashboard can send, is given back: the customer is never asked for it again.
 */
export function refundReason(money: OrderMoney, amount: number): RefundRow["reason"] {
  if (money.cancelled) return "cancelled";
  return amount <= money.owedBack ? "overpaid" : "given_back";
}

/**
 * contracts/money.md "Refunds", "By bank transfer": only money owed back, which on a cancelled
 * order is the rest after Paymob. Money given back goes only through Paymob.
 */
export function bankTransferAllowed(money: OrderMoney): number {
  return money.owedBack;
}
