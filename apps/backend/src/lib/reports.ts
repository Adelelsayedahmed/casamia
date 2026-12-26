// The owner's reports (feature 005, FR-042 to FR-044, contracts/money.md "Reports", research R11):
// every figure of a period, worked out on request from the orders `report-orders.ts` reads and
// stored nowhere. An order's total, its payments and what is still to pay come from the same code as
// its own page, so a report and an order never disagree. Pure. Money code: 100% coverage
// (constitution V).
import { egyptDay } from "./egypt-days";
import { csvCell } from "./newsletter";
import { lineTotal } from "./bag-money";
import {
  methodOf,
  moneyOf,
  type OrderedOrder,
  paymentsOf,
  type PaymentWay,
  RECORDED_WAYS,
} from "./order-payments";
import { orderTotals, type PricedOrder } from "./order-view";
import { WAY_NAMES } from "./way-names";

/** The first and the last day of a report, Egypt time, YYYY-MM-DD. */
export interface Period {
  from: string;
  to: string;
}

/** What a report needs of an order. */
export interface ReportOrder extends OrderedOrder, PricedOrder {
  id: string;
  display_id: number;
  /** Whose order it is, as the team reads it. */
  name: string;
  created_at: string;
  canceled_at: string | null;
  items: (PricedOrder["items"][number] & {
    id: string;
    /** Null for a piece written by hand on an order. */
    product_id: string | null;
    title: string;
    thumbnail: string | null;
  })[];
  /** How many pieces of each line (by its id) came back in settled returns. */
  returned: Record<string, number>;
}

/** A piece with how many were sold and for how much; `productId` finds its name of today. */
export interface BestSeller {
  productId: string | null;
  name: string;
  photo: string | null;
  pieces: number;
  amount: number;
}

interface Orders {
  count: number;
  total: number;
}

/** An order as the reports name it. */
export interface NamedOrder {
  id: string;
  number: number;
  name: string;
}

export interface Report {
  placed: Orders;
  cancelled: Orders;
  /** Every way to pay, also with nothing collected. */
  collected: { way: PaymentWay; amount: number }[];
  refunded: number;
  net: number;
  bestSellers: BestSeller[];
  /** Cash on delivery, as it stands now, whatever the period. */
  stillToPay: {
    orders: (NamedOrder & { amount: number })[];
    total: number;
  };
  /**
   * In none of the figures: orders whose amounts the shop's own code refuses, as Medusa's "Edit order"
   * can make them (more than 99 of a piece, half a pound, a code worth more than its pieces).
   */
  notCounted: NamedOrder[];
}

const WAYS: readonly PaymentWay[] = ["online", ...RECORDED_WAYS];
const MOST = 10;

const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);
const named = ({ id, display_id, name }: ReportOrder): NamedOrder => ({
  ...{ id, number: display_id, name },
});
const byNumber = (a: NamedOrder, b: NamedOrder) => a.number - b.number;

/** An order with its amounts. */
interface Worked {
  order: ReportOrder;
  total: number;
  stillToPay: number;
  sold: BestSeller[];
}
const counted = (orders: Worked[]): Orders => ({
  count: orders.length,
  total: sum(orders.map(({ total }) => total)),
});

/** Its amounts; null when they can't be worked out: one order never takes the whole report with it. */
function worked(order: ReportOrder): Worked | null {
  try {
    const { total } = orderTotals(order);
    const { stillToPay } = moneyOf(order, total);
    return { order, total, stillToPay, sold: soldOn(order) };
  } catch {
    return null;
  }
}

/** The figures of a period, from every order it touches and every order still to pay. */
export function reportOf(all: ReportOrder[], { from, to }: Period): Report {
  // A day the team gave (YYYY-MM-DD) is midnight UTC, still the same day in Egypt.
  const within = (at: string | null) => {
    if (at === null) return false;
    const day = egyptDay(new Date(at));
    return day >= from && day <= to;
  };
  const every = all.map((order) => ({ order, amounts: worked(order) }));
  const works = every.flatMap(({ amounts }) => amounts ?? []);
  const orders = works.map(({ order }) => order);
  const placed = works.filter(({ order }) => within(order.created_at));
  const payments = orders
    .flatMap(paymentsOf)
    .filter((payment) => payment.removed === null && within(payment.paidOn));
  const collected = WAYS.map((way) => ({
    way,
    amount: sum(payments.filter((payment) => payment.way === way).map(({ amount }) => amount)),
  }));
  const refunded = sum(
    orders
      .flatMap((order) => order.order_refunds)
      .filter((refund) => refund.status === "sent" && within(refund.sent_at))
      .map(({ amount }) => amount),
  );
  const toPay = works
    .filter(({ order, stillToPay }) => stillToPay > 0 && methodOf(order) === "cash_on_delivery")
    .map(({ order, stillToPay }) => ({ ...named(order), amount: stillToPay }))
    .sort(byNumber);
  return {
    placed: counted(placed),
    cancelled: counted(works.filter(({ order }) => within(order.canceled_at))),
    collected,
    refunded,
    net: sum(collected.map(({ amount }) => amount)) - refunded,
    bestSellers: bestSellers(placed.flatMap(({ sold }) => sold)),
    stillToPay: { orders: toPay, total: sum(toPay.map(({ amount }) => amount)) },
    notCounted: every
      .filter(({ amounts }) => amounts === null)
      .map(({ order }) => named(order))
      .sort(byNumber),
  };
}

/**
 * What an order sold, line by line: how many, and what was paid for them after codes. A cancelled order
 * and the pieces that came back count for nothing (contracts/money.md, "A return's amount", rule 1:
 * what was paid for a line, in proportion, rounded down).
 */
function soldOn({ status, items, returned }: ReportOrder): BestSeller[] {
  if (status === "canceled") return [];
  return items.map((item) => {
    const back = returned[item.id] ?? 0;
    const paid =
      lineTotal(item.unit_price, item.quantity) -
      sum(item.adjustments.map((a) => Number(a.amount)));
    return {
      productId: item.product_id,
      name: item.title,
      photo: item.thumbnail,
      pieces: item.quantity - back,
      amount: paid - Number((BigInt(paid) * BigInt(back)) / BigInt(item.quantity)),
    };
  });
}

/** The ten pieces sold most: each one's lines added up, by number, then amount. */
function bestSellers(lines: BestSeller[]): BestSeller[] {
  const sold = new Map<string, BestSeller>();
  for (const line of lines) {
    const key = line.productId ?? line.name;
    const before = sold.get(key);
    sold.set(key, {
      ...line,
      pieces: (before?.pieces ?? 0) + line.pieces,
      amount: (before?.amount ?? 0) + line.amount,
    });
  }
  return [...sold.values()]
    .filter(({ pieces }) => pieces > 0)
    .sort((a, b) => b.pieces - a.pieces || b.amount - a.amount || a.name.localeCompare(b.name))
    .slice(0, MOST);
}

/**
 * The same figures as a file for a spreadsheet: one table, amounts as plain numbers. It starts with
 * the byte order mark, without which Excel shows Arabic names as Latin letters; a name a spreadsheet
 * would run as a formula is written so that it doesn't (`csvCell`).
 */
export function reportCsv(report: Report, { from, to }: Period, today: string): string {
  const { placed, cancelled, collected, stillToPay } = report;
  type Row = [part: string, name: string, order: string, howMany: string, amount: string];
  const rows: Row[] = [
    ["Part", "Name", "Order", "How many", "Amount (EGP)"],
    ["Report", `${from} to ${to}`, "", "", ""],
    ["Report", `Made on ${today}`, "", "", ""],
    ["Orders", "Placed", "", String(placed.count), String(placed.total)],
    ["Orders", "Cancelled", "", String(cancelled.count), String(cancelled.total)],
    ...collected.map(({ way, amount }): Row => [
      "Money collected",
      WAY_NAMES[way],
      "",
      "",
      String(amount),
    ]),
    ["Money collected", "In all", "", "", String(report.net + report.refunded)],
    ["Money refunded", "In all", "", "", String(report.refunded)],
    ["Net collected", "In all", "", "", String(report.net)],
    ...report.bestSellers.map(({ name, pieces, amount }): Row => [
      "Best sellers",
      csvCell(name),
      "",
      String(pieces),
      String(amount),
    ]),
    ...stillToPay.orders.map(({ number, name, amount }): Row => [
      "Still to pay now",
      csvCell(name),
      String(number),
      "",
      String(amount),
    ]),
    ["Still to pay now", "In all", "", String(stillToPay.orders.length), String(stillToPay.total)],
    ...report.notCounted.map(({ number, name }): Row => [
      "Not counted: its amounts can't be worked out",
      csvCell(name),
      String(number),
      "",
      "",
    ]),
  ];
  return `\uFEFF${rows.map((row) => row.join(",")).join("\r\n")}\r\n`;
}
