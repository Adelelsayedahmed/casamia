// The returns of an order (feature 005, data-model.md D42, contracts/money.md "A return's amount"): what
// can still be returned, what would come back for it, and each return as the customer and the team see
// it. The rules are return-rules.ts's; here they meet the order's lines, prices and days. Money code:
// 100% coverage (constitution V).
import type { MedusaContainer } from "@medusajs/framework/types";
import type { BackBy, Reason, ReturnItem, ReturnStatus } from "../modules/return-request/values";
import { lineTotal } from "./bag-money";
import { readGovernorateFees } from "./delivery-fees";
import { egyptDay } from "./egypt-days";
import { toldOf } from "./order-progress";
import type { Told } from "./order-stages";
import { moneyOf, type OrderRefundRecord } from "./order-payments";
import { openFailures } from "./order-refunds";
import { type OrderRecord, orderStatus, orderTotals } from "./order-view";
import { type PieceOrdered, pieceOrdered, readPieces } from "./piece-ordered";
import {
  type AskedItem,
  canReturn,
  comesTo,
  daysAfter,
  LAST_DAY,
  type Offer,
  offerFor,
  type PricedItem,
  pricedItems,
  quantityLeft,
  reasonsFor,
  refundDue,
  type SoldLine,
} from "./return-rules";

/** A return as the order's records hold it. */
export interface ReturnRecord {
  id: string;
  status: ReturnStatus;
  items: ReturnItem[];
  explanation: string | null;
  back_by: BackBy;
  trip_fee: number;
  offered: number;
  delivery: number;
  asked_by: "customer" | "team";
  answer: string | null;
  received_at: string | null;
  amount: number | null;
  created_at: string;
}

/** The order's returns, oldest first. */
export const returnsOf = (order: Pick<OrderRecord, "return_requests">): ReturnRecord[] =>
  [...order.return_requests].sort(
    (a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
  );

/** The order's lines with what was paid for each, after a code, and how each was sold. */
export async function soldLines(
  container: MedusaContainer,
  order: OrderRecord,
): Promise<SoldLine[]> {
  const told = await toldOf(container, order);
  return order.items.map((item) => ({
    id: item.id,
    quantity: item.quantity,
    delivered: item.detail.delivered_quantity,
    paid:
      lineTotal(item.unit_price, item.quantity) -
      item.adjustments.reduce((sum, { amount }) => sum + Number(amount), 0),
    madeToOrder: (told.get(item.id) as Told).madeToOrder,
  }));
}

/** A line that can still be returned, how many of it and why. */
export interface ReturnableLine {
  lineId: string;
  quantityLeft: number;
  reasons: Reason[];
}

const returnable = (
  lines: readonly SoldLine[],
  order: OrderRecord,
  days: { deliveredDay: string; today: string },
): ReturnableLine[] =>
  lines
    .map((line) => ({
      lineId: line.id,
      quantityLeft: quantityLeft(line, order.return_requests),
      reasons: reasonsFor(line, days),
    }))
    .filter(({ quantityLeft, reasons }) => quantityLeft > 0 && reasons.length > 0);

/** The day it was delivered, in Egypt; null for an order that wasn't. */
export function deliveredOn(order: OrderRecord): string | null {
  const { status, at } = orderStatus(order);
  return status === "delivered" ? egyptDay(new Date(at as string)) : null;
}

/** Who asks: a customer within the days of each reason; the team, by hand, at any time (D42). */
export type AskedBy = "customer" | "team";

/** What can still be returned of the order, by whom asks. */
export async function returnableLines(
  container: MedusaContainer,
  order: OrderRecord,
  by: AskedBy,
): Promise<ReturnableLine[]> {
  const deliveredDay = deliveredOn(order);
  if (deliveredDay === null) return [];
  const today = by === "team" ? deliveredDay : egyptDay(new Date());
  return returnable(await soldLines(container, order), order, { deliveredDay, today });
}

/** The delivery fee of the order's governorate today; null when it has none. */
async function feeToday(container: MedusaContainer, order: OrderRecord): Promise<number | null> {
  const fees = await readGovernorateFees(container);
  return fees.find(({ code }) => code === order.shipping_address.province)?.fee ?? null;
}

/** What is asked for: the pieces, and how they come back. */
export interface Asked {
  items: AskedItem[];
  backBy: BackBy;
}

/** The delivery fee paid on the order: 0 once an offer waived it. */
export function deliveryPaidOn(order: OrderRecord): number {
  const { deliveryFee, deliveryWaived } = orderTotals(order);
  return deliveryWaived ? 0 : deliveryFee;
}

/**
 * What comes back for these pieces (contracts/money.md), and what was paid for each; null when they
 * can't be returned so.
 */
export async function quoteFor(
  container: MedusaContainer,
  order: OrderRecord,
  { items, backBy }: Asked,
  by: AskedBy,
): Promise<{ offer: Offer; items: PricedItem[] } | null> {
  if (!canReturn(items, await returnableLines(container, order, by))) return null;
  const sold = { lines: await soldLines(container, order), returns: order.return_requests };
  const priced = pricedItems(items, sold);
  const offer = offerFor({
    ...{ ...sold, items: priced, backBy },
    feeToday: await feeToday(container, order),
    deliveryPaid: deliveryPaidOn(order),
  });
  return { offer, items: priced };
}

/** What the customer can ask to return, until when (FR-033). */
export interface ReturnOffer {
  /** The last day for any reason. */
  until: string;
  /** The last day for a piece that is faulty, damaged or not what they ordered. */
  faultyUntil: string;
  lines: ReturnableLine[];
  /** What collecting costs them after a change of mind; 0 when it costs nothing. */
  tripFee: number;
}

/** One of the order's returns, as its customer follows it (FR-036). */
export interface ReturnView {
  id: string;
  status: ReturnStatus;
  items: AskedItem[];
  backBy: BackBy;
  tripFee: number;
  offered: number;
  /** What the Owner settled; null until then. */
  amount: number | null;
  /** How much of it goes back to them: less than settled when some was still to pay. */
  sentBack: number | null;
  /** How much of that is not sent yet: a transfer to make, or one Paymob has still to take. */
  onItsWay: number;
  /** The team's reason, when it was declined. */
  answer: string | null;
  askedAt: string;
}

export interface ReturnsView {
  /** Null once it is over, or with nothing left to return. */
  offer: ReturnOffer | null;
  requests: ReturnView[];
}

const sum = (refunds: readonly OrderRefundRecord[]) =>
  refunds.reduce((all, { amount }) => all + amount, 0);
/** The refunds that pay a return back, sent or not. */
const refundsFor = (order: OrderRecord, id: string) =>
  order.order_refunds.filter(({ return_id }) => return_id === id);

/** How much of the return's money has still to be sent; one Paymob refused, until it is made good. */
export function onItsWay(order: OrderRecord, id: string): number {
  const open = openFailures(order, moneyOf(order, orderTotals(order).total));
  return sum(
    refundsFor(order, id).filter((refund) =>
      refund.status === "failed" ? open.includes(refund) : refund.status !== "sent",
    ),
  );
}

export async function returnsView(
  container: MedusaContainer,
  order: OrderRecord,
): Promise<ReturnsView> {
  const lines = await returnableLines(container, order, "customer");
  const deliveredDay = deliveredOn(order);
  return {
    offer:
      deliveredDay === null || lines.length === 0
        ? null
        : {
            until: daysAfter(deliveredDay, LAST_DAY.changed_mind),
            faultyUntil: daysAfter(deliveredDay, LAST_DAY.faulty),
            lines,
            tripFee: (await feeToday(container, order)) ?? 0,
          },
    requests: returnsOf(order).map((request) => ({
      id: request.id,
      status: request.status,
      items: request.items.map(({ lineId, quantity, reason }) => ({ lineId, quantity, reason })),
      backBy: request.back_by,
      tripFee: request.trip_fee,
      offered: request.offered,
      amount: request.amount,
      sentBack: request.amount === null ? null : sum(refundsFor(order, request.id)),
      onItsWay: onItsWay(order, request.id),
      answer: request.answer,
      askedAt: new Date(request.created_at).toISOString(),
    })),
  };
}

/**
 * The last day to send its money back (FR-040): from the day its pieces came back until all of it is
 * sent. Null while there is nothing to send.
 */
export const dueOf = (
  { status, received_at, offered }: Pick<ReturnRecord, "status" | "received_at" | "offered">,
  onItsWay: number,
): string | null =>
  (status === "received" && offered > 0) || onItsWay > 0
    ? refundDue(egyptDay(new Date(received_at as string)))
    : null;

/** One of the order's returns, as the team sees it (contracts/admin-api.md `PanelReturn`). */
export interface PanelReturn extends Omit<ReturnView, "items"> {
  items: (PieceOrdered &
    ReturnItem & {
      /** One made for the customer is never sold again. */
      madeToOrder: boolean;
    })[];
  explanation: string | null;
  askedBy: ReturnRecord["asked_by"];
  receivedAt: string | null;
  /** What it comes to now its pieces are back, for the Owner to settle; null before and after. */
  comesTo: number | null;
  /** The last day to send the money back, once the pieces are back (FR-040). */
  refundDue: string | null;
}

/** A line the team can start a return for, with its piece. */
export type Returnable = ReturnableLine & PieceOrdered;

/** The order's returns for the team, and what a customer who calls can still return. */
export async function panelReturns(
  container: MedusaContainer,
  order: OrderRecord,
): Promise<{ returns: PanelReturn[]; returnable: Returnable[] }> {
  const lines = await returnableLines(container, order, "team");
  if (order.return_requests.length === 0 && lines.length === 0) {
    return { returns: [], returnable: [] };
  }
  const pieces = await readPieces(container, order.items);
  const told = await toldOf(container, order);
  const pieceOf = (lineId: string) =>
    pieceOrdered(
      order.items.find(({ id }) => id === lineId) as OrderRecord["items"][number],
      pieces,
    );
  const { requests } = await returnsView(container, order);
  const records = returnsOf(order);
  const sold = { lines: await soldLines(container, order), deliveryPaid: deliveryPaidOn(order) };
  return {
    returns: requests.map((request, at) => {
      const record = records[at] as ReturnRecord;
      return {
        ...request,
        items: record.items.map((item) => ({
          ...pieceOf(item.lineId),
          ...item,
          madeToOrder: (told.get(item.lineId) as Told).madeToOrder,
        })),
        explanation: record.explanation,
        askedBy: record.asked_by,
        receivedAt: record.received_at === null ? null : new Date(record.received_at).toISOString(),
        comesTo:
          record.status === "received"
            ? comesTo({ ...sold, request: record, others: records.filter((one) => one !== record) })
            : null,
        refundDue: dueOf(record, request.onItsWay),
      };
    }),
    returnable: lines.map((line) => ({ ...pieceOf(line.lineId), ...line })),
  };
}
