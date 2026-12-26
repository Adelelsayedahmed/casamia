// The orders to make, as the workshop sees them (feature 005, FR-005, FR-017): the number, the pieces
// with their photo, size, fabric and quantity, the stage and the due day. Nothing about the customer
// or money is in it; the delivery's note and courier are read with the stage, and left out.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { Role } from "./access";
import {
  ordersOfRows,
  PROGRESS_FIELDS,
  type ProgressRecord,
  progressService,
  toldOf,
} from "./order-progress";
import { type Moves, movesOf, type Stage, STAGES, type Told } from "./order-stages";
import { lateNow } from "./order-timeline";
import { type EndedOrder, inBagOrder, type OrderRecord, orderStatus } from "./order-view";
import { type PieceOrdered, pieceOrdered, readPieces } from "./piece-ordered";

export interface WorkshopPiece extends PieceOrdered {
  madeToOrder: boolean;
}

export interface WorkshopOrder {
  id: string;
  number: number;
  stage: Stage;
  /** YYYY-MM-DD; null when none of its pieces has a lead time. */
  dueDay: string | null;
  late: boolean;
  pieces: WorkshopPiece[];
}

/** The stages an order is still to make in; one that is ready leaves the list. */
const TO_MAKE = STAGES.filter((stage) => stage !== "ready");

type ToMake = Pick<OrderRecord, "id" | "display_id" | "created_at" | "sales_channel_id"> &
  EndedOrder & {
    order_progress?: ProgressRecord | null;
    items: OrderRecord["items"];
  };

const FIELDS = [
  "id",
  "display_id",
  "status",
  "canceled_at",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
  "created_at",
  "sales_channel_id",
  "items.id",
  "items.product_id",
  "items.variant_id",
  "items.product_handle",
  "items.product_title",
  "items.variant_title",
  "items.thumbnail",
  "items.quantity",
  "items.unit_price",
  "items.metadata",
  "items.created_at",
  ...PROGRESS_FIELDS,
];

/** Those of these orders that are still open at one of these stages, with something made to order. */
async function readToMake(
  container: MedusaContainer,
  ids: string[],
  stages: readonly Stage[],
): Promise<WorkshopOrder[]> {
  if (ids.length === 0) return [];
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({ entity: "order", fields: FIELDS, filters: { id: ids } });
  // Medusa's amounts are big numbers; as JSON they are numbers.
  const orders = (JSON.parse(JSON.stringify(data)) as ToMake[]).flatMap((order) => {
    const row = order.order_progress;
    return row?.has_made_to_order === true &&
      stages.includes(row.stage) &&
      orderStatus(order).status === "placed"
      ? [{ ...order, row }]
      : [];
  });
  const pieces = await readPieces(
    container,
    orders.flatMap((order) => order.items),
  );
  return Promise.all(
    orders.map(async (order) => {
      const { stage, due_day } = order.row;
      const told = await toldOf(container, order);
      return {
        id: order.id,
        number: order.display_id,
        stage,
        dueDay: due_day,
        late: lateNow(stage, due_day),
        pieces: inBagOrder(order.items).map((item) => ({
          ...pieceOrdered(item, pieces),
          madeToOrder: (told.get(item.id) as Told).madeToOrder,
        })),
      };
    }),
  );
}

/** Earliest due day first, so late ones lead; one with no day last; then the oldest order. */
const byDueDay = (a: WorkshopOrder, b: WorkshopOrder) =>
  (a.dueDay ?? "9999").localeCompare(b.dueDay ?? "9999") || a.number - b.number;

/** The orders to make: placed, in production or in quality check, with something made to order. */
export async function workshopList(container: MedusaContainer): Promise<WorkshopOrder[]> {
  const rows = await progressService(container).listOrderProgresses(
    { open: true, has_made_to_order: true, stage: TO_MAKE },
    { select: ["id"], take: null },
  );
  const ids = await ordersOfRows(
    container,
    rows.map(({ id }) => id),
  );
  return (await readToMake(container, ids, TO_MAKE)).sort(byDueDay);
}

/** One of them, or one just made ready (so a mistake can be put right), with where it can go. */
export async function workshopOrder(
  container: MedusaContainer,
  orderId: string,
  role: Role,
): Promise<(WorkshopOrder & Moves) | null> {
  const [order] = await readToMake(container, [orderId], STAGES);
  return order === undefined ? null : { ...order, ...movesOf(order.stage, true, role) };
}
