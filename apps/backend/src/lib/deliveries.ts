// The Deliveries page (feature 005, FR-009, FR-010, contracts/admin-api.md "Deliveries"): the open orders
// that are ready or have a day, with all the driver needs and the cash to collect. An order leaves it
// once it is delivered or cancelled.
import { formatMobile } from "@casamia/phone";
import type { MedusaContainer } from "@medusajs/framework/types";
import { type Governorate, governorateOf } from "../scripts/seed-data/governorates";
import { addressView, type AddressView } from "./checkout-details";
import { type DeliveryPlan, planOf } from "./delivery-plan";
import { egyptDay } from "./egypt-days";
import { moneyOf } from "./order-payments";
import { ordersOfRows, progressService } from "./order-progress";
import type { Stage } from "./order-stages";
import {
  inBagOrder,
  type OrderRecord,
  orderStatus,
  orderTotals,
  readOrders,
  waitingRequest,
} from "./order-view";
import { type PieceOrdered, pieceOrdered, readPieces } from "./piece-ordered";

export interface Stop {
  id: string;
  number: number;
  stage: Stage;
  name: string;
  mobile: string;
  /** Its English name. */
  governorate: string;
  address: AddressView;
  pieces: PieceOrdered[];
  /** The day agreed, the hours, who brings it and the note; null with no day yet. */
  plan: DeliveryPlan | null;
  /** The cash still to pay when it is delivered. */
  toCollect: number;
  /** The customer asked to cancel it, and waits for an answer. */
  cancelAsked: boolean;
}

export interface Deliveries {
  /** Ready, with no day yet: the one that waits longest first. */
  noDay: Stop[];
  /** Not delivered on its day: the oldest first. */
  overdue: Stop[];
  /** Today and later, in order. */
  days: { day: string; stops: Stop[] }[];
}

/** By the hour it starts; those without hours last, then by number. */
const byHour = (a: Stop, b: Stop) =>
  (a.plan?.from ?? "99").localeCompare(b.plan?.from ?? "99") || a.number - b.number;

async function stopsOf(container: MedusaContainer): Promise<Stop[]> {
  const rows = await progressService(container).listOrderProgresses(
    { open: true, $or: [{ stage: "ready" }, { delivery_day: { $ne: null } }] },
    { select: ["id"], take: null },
  );
  const ids = await ordersOfRows(
    container,
    rows.map(({ id }) => id),
  );
  const orders = (ids.length === 0 ? [] : await readOrders(container, { id: ids })).filter(
    // Delivered or cancelled a moment ago, its row is closed a moment later.
    (order) => orderStatus(order).status === "placed",
  );
  const pieces = await readPieces(
    container,
    orders.flatMap((order) => order.items),
  );
  return orders.map((order) => {
    const address = addressView(order.shipping_address) as AddressView;
    return {
      id: order.id,
      number: order.display_id,
      stage: (order.order_progress as NonNullable<OrderRecord["order_progress"]>).stage,
      name: order.shipping_address.first_name as string,
      mobile: formatMobile(order.shipping_address.phone as string),
      // Placing checks the governorate, so it is one of the 27.
      governorate: (governorateOf(address.governorate) as Governorate).name,
      address,
      pieces: inBagOrder(order.items).map((item) => pieceOrdered(item, pieces)),
      plan: planOf(order.order_progress),
      toCollect: moneyOf(order, orderTotals(order).total).stillToPay,
      cancelAsked: waitingRequest(order) !== null,
    };
  });
}

export async function deliveriesToPlan(container: MedusaContainer): Promise<Deliveries> {
  const stops = await stopsOf(container);
  const today = egyptDay(new Date());
  const days = [...new Set(stops.flatMap(({ plan }) => (plan === null ? [] : [plan.day])))].sort();
  const on = (day: string) => stops.filter(({ plan }) => plan?.day === day).sort(byHour);
  return {
    noDay: stops.filter(({ plan }) => plan === null).sort((a, b) => a.number - b.number),
    overdue: days.filter((day) => day < today).flatMap(on),
    days: days.filter((day) => day >= today).map((day) => ({ day, stops: on(day) })),
  };
}
