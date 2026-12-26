// What can be returned, until when, and what the customer gets back (feature 005, FR-033 to FR-040,
// contracts/money.md "A return's amount" and "A return's last day"). Pure: amounts are whole pounds,
// days are Egypt's. Money code: 100% coverage (constitution V).
import type { BackBy, Reason, ReturnItem, ReturnStatus } from "../modules/return-request/values";

/** The last day of each reason, counted from the day of the delivery, which is day 0. */
export const LAST_DAY: Record<Reason, number> = { changed_mind: 14, faulty: 30, wrong_piece: 30 };
/** A refund is due this many days after the pieces came back (FR-040). */
const REFUND_DUE = 7;

/** "2027-01-20", 14 days after "2027-01-06". */
export const daysAfter = (day: string, days: number): string =>
  new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);

/** The day the refund is due, for pieces that came back on this day. */
export const refundDue = (receivedDay: string): string => daysAfter(receivedDay, REFUND_DUE);

/** A line of the order, as returns need it. */
export interface SoldLine {
  id: string;
  quantity: number;
  /** What was paid for all of it, after discounts. */
  paid: number;
  madeToOrder: boolean;
}

/** A return already asked for on the order. */
export interface AskedReturn {
  status: ReturnStatus;
  items: ReturnItem[];
}

/** What is asked for, before its pieces are back. */
export type AskedItem = Pick<ReturnItem, "lineId" | "quantity" | "reason">;

/** The reasons a line can still be returned for: a piece made to order only when something is wrong. */
export function reasonsFor(
  { madeToOrder }: Pick<SoldLine, "madeToOrder">,
  { deliveredDay, today }: { deliveredDay: string; today: string },
): Reason[] {
  const reasons: Reason[] = madeToOrder
    ? ["faulty", "wrong_piece"]
    : ["changed_mind", "faulty", "wrong_piece"];
  return reasons.filter((reason) => today <= daysAfter(deliveredDay, LAST_DAY[reason]));
}

/** The items of the returns that still count: all but the declined ones. */
const counted = (returns: readonly AskedReturn[]): ReturnItem[] =>
  returns.filter(({ status }) => status !== "declined").flatMap(({ items }) => items);

const quantityOf = (items: readonly AskedItem[], lineId: string): number =>
  items.reduce((sum, item) => (item.lineId === lineId ? sum + item.quantity : sum), 0);

/** How many of a line are not asked for yet. */
export const quantityLeft = (
  { id, quantity }: Pick<SoldLine, "id" | "quantity">,
  returns: readonly AskedReturn[],
): number => quantity - quantityOf(counted(returns), id);

/**
 * What was paid for the first `pieces` of a line: in proportion, rounded down, so that the last piece
 * takes the remainder and all of them together make what the line cost.
 */
const paidFor = ({ paid, quantity }: SoldLine, pieces: number): number =>
  Number((BigInt(paid) * BigInt(pieces)) / BigInt(quantity));

export interface Offer {
  /** What was paid for the pieces. */
  pieces: number;
  /** What bringing them back costs the customer. */
  tripFee: number;
  /** The first delivery's fee, given back with the whole order. */
  delivery: number;
  /** What they get back. */
  offered: number;
}

/** contracts/money.md "A return's amount", rules 1 to 4. */
export function offerFor({
  lines,
  returns,
  items,
  backBy,
  feeToday,
  deliveryPaid,
}: {
  lines: readonly SoldLine[];
  /** The order's returns so far. */
  returns: readonly AskedReturn[];
  items: readonly AskedItem[];
  backBy: BackBy;
  /** The governorate's delivery fee today; null when it has none. */
  feeToday: number | null;
  /** The delivery fee paid on the order: 0 once an offer waived it. */
  deliveryPaid: number;
}): Offer {
  const before = counted(returns);
  const all = [...before, ...items];
  const pieces = lines.reduce((sum, line) => {
    const earlier = quantityOf(before, line.id);
    return sum + paidFor(line, earlier + quantityOf(items, line.id)) - paidFor(line, earlier);
  }, 0);
  const tripFee =
    backBy === "collected" && items.every(({ reason }) => reason === "changed_mind")
      ? (feeToday ?? 0)
      : 0;
  const wholeOrder = lines.every((line) => quantityOf(all, line.id) === line.quantity);
  const delivery =
    wholeOrder && all.every(({ reason }) => reason !== "changed_mind") ? deliveryPaid : 0;
  return { pieces, tripFee, delivery, offered: Math.max(pieces - tripFee + delivery, 0) };
}

/** Whether these can be returned: each line of the order once, with a reason it takes, and not more
 * than is left of it. */
export const canReturn = (
  items: readonly AskedItem[],
  allowed: readonly { lineId: string; quantityLeft: number; reasons: readonly Reason[] }[],
): boolean =>
  new Set(items.map(({ lineId }) => lineId)).size === items.length &&
  items.every(({ lineId, quantity, reason }) => {
    const line = allowed.find((one) => one.lineId === lineId);
    return line !== undefined && quantity <= line.quantityLeft && line.reasons.includes(reason);
  });
