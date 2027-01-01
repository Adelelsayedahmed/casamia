// What can be returned, until when, and what the customer gets back (feature 005, FR-033 to FR-040,
// contracts/money.md "A return's amount" and "A return's last day"). Pure: amounts are whole pounds,
// days are Egypt's. Money code: 100% coverage (constitution V).
import type { BackBy, Reason, ReturnItem, ReturnStatus } from "../modules/return-request/values";

/** The last day of each reason, counted from the day of the delivery, which is day 0. */
export const LAST_DAY: Record<Reason, number> = { changed_mind: 14, faulty: 30, wrong_piece: 30 };
/** A refund is due this many days after the pieces came back (FR-040). */
export const REFUND_DUE = 7;

/** "2027-01-20", 14 days after "2027-01-06". */
export const daysAfter = (day: string, days: number): string =>
  new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);

/** The day the refund is due, for pieces that came back on this day. */
export const refundDue = (receivedDay: string): string => daysAfter(receivedDay, REFUND_DUE);

/** A line of the order, as returns need it. */
export interface SoldLine {
  id: string;
  quantity: number;
  /** How many of them were delivered: fewer once a piece is added to the order afterwards. */
  delivered: number;
  /** What was paid for all of it, after discounts. */
  paid: number;
  madeToOrder: boolean;
}

/** A return already asked for on the order. */
export interface AskedReturn {
  status: ReturnStatus;
  items: ReturnItem[];
  /** The first delivery's fee in what they were told; once settled, in what went back. */
  delivery: number;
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

/** What is asked for, with what was paid for it. */
export type PricedItem = AskedItem & Pick<ReturnItem, "paid">;

/** The returns that still count: all but the declined ones. */
const counted = <T extends AskedReturn>(returns: readonly T[]): T[] =>
  returns.filter(({ status }) => status !== "declined");
const itemsOf = (returns: readonly AskedReturn[]): ReturnItem[] =>
  returns.flatMap(({ items }) => items);

const quantityOf = (items: readonly AskedItem[], lineId: string): number =>
  items.reduce((sum, item) => (item.lineId === lineId ? sum + item.quantity : sum), 0);

/** How many of a line are not asked for yet. */
export const quantityLeft = (
  { id, delivered }: Pick<SoldLine, "id" | "delivered">,
  returns: readonly AskedReturn[],
): number => delivered - quantityOf(itemsOf(counted(returns)), id);

/**
 * What was paid for the first `pieces` of a line: in proportion, rounded down, so that the last piece
 * takes the remainder and all of them together make what the line cost.
 */
const paidFor = ({ paid, quantity }: SoldLine, pieces: number): number =>
  Number((BigInt(paid) * BigInt(pieces)) / BigInt(quantity));

/**
 * What was paid for each of these (contracts/money.md, rule 1): what the line's pieces come to, those
 * asked for before included, less what those were counted at.
 */
export const pricedItems = (
  items: readonly AskedItem[],
  { lines, returns }: { lines: readonly SoldLine[]; returns: readonly AskedReturn[] },
): PricedItem[] => {
  const before = itemsOf(counted(returns));
  return items.map((item) => {
    const line = lines.find(({ id }) => id === item.lineId) as SoldLine;
    const earlier = before.filter(({ lineId }) => lineId === item.lineId);
    const all = paidFor(line, quantityOf(earlier, line.id) + item.quantity);
    // A price lowered on the order since could make them more than the line.
    return { ...item, paid: Math.max(all - earlier.reduce((sum, { paid }) => sum + paid, 0), 0) };
  });
};

/** Whether these are every piece delivered, each with something wrong with it (rule 3). */
const allWrong = (lines: readonly SoldLine[], items: readonly AskedItem[]): boolean =>
  lines.every(({ id, delivered }) => quantityOf(items, id) === delivered) &&
  items.every(({ reason }) => reason !== "changed_mind");

/** What is left of the first delivery's fee: these returns have the rest of it. */
const deliveryLeft = (deliveryPaid: number, returns: readonly AskedReturn[]): number =>
  Math.max(deliveryPaid - counted(returns).reduce((sum, { delivery }) => sum + delivery, 0), 0);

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
  items: readonly PricedItem[];
  backBy: BackBy;
  /** The governorate's delivery fee today; null when it has none. */
  feeToday: number | null;
  /** The delivery fee paid on the order: 0 once an offer waived it. */
  deliveryPaid: number;
}): Offer {
  const pieces = items.reduce((sum, { paid }) => sum + paid, 0);
  const tripFee =
    backBy === "collected" && items.every(({ reason }) => reason === "changed_mind")
      ? (feeToday ?? 0)
      : 0;
  const delivery = allWrong(lines, [...itemsOf(counted(returns)), ...items])
    ? deliveryLeft(deliveryPaid, returns)
    : 0;
  return { pieces, tripFee, delivery, offered: Math.max(pieces - tripFee + delivery, 0) };
}

/** A return the Owner settles, among the order's others. */
interface Settling {
  lines: readonly SoldLine[];
  request: AskedReturn & { offered: number };
  /** The order's other returns. */
  others: readonly AskedReturn[];
  deliveryPaid: number;
}

/**
 * What a return comes to now that its pieces are back (rule 5): what they were told, but with the first
 * delivery's fee only when the whole order really is back. Another return may have been declined since,
 * or not have come back yet; the fee then goes with the one that completes the order.
 */
export function comesTo({ lines, request, others, deliveryPaid }: Settling): number {
  const back = others.filter(({ status }) => status === "received" || status === "refunded");
  const delivery = allWrong(lines, itemsOf([...back, request]))
    ? deliveryLeft(deliveryPaid, others)
    : 0;
  return request.offered - request.delivery + delivery;
}

/** How much of the amount it was settled at is the first delivery's fee: what is beyond its pieces. */
export const deliveryIn = (
  amount: number,
  { request, others, deliveryPaid }: Omit<Settling, "lines">,
): number =>
  Math.min(
    Math.max(amount - (request.offered - request.delivery), 0),
    deliveryLeft(deliveryPaid, others),
  );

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
