// The orders to make, as the workshop sees them (feature 005, FR-005, FR-017): the number, the pieces
// with their photo, size, fabric and quantity, the stage and the due day. Nothing about the customer
// or money is in it, or even read for it.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { Role } from "./access";
import type { CustomSize } from "./bag-check";
import { pieceShown, VIEW_FIELDS, type ViewPiece } from "./bag-view";
import { PROGRESS_FIELDS, type ProgressRecord, progressService, toldOf } from "./order-progress";
import { type Moves, movesOf, type Stage, STAGES, type Told } from "./order-stages";
import { lateNow } from "./order-timeline";
import { type EndedOrder, inBagOrder, type OrderRecord, orderStatus } from "./order-view";

export interface WorkshopPiece {
  photo: string | null;
  name: string;
  options: { name: string; value: string }[];
  customSize: CustomSize | null;
  quantity: number;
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
    items: (OrderRecord["items"][number] & { variant_title: string | null })[];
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
  const { data: products } = await query.graph({
    entity: "product",
    fields: VIEW_FIELDS,
    filters: { id: [...new Set(orders.flatMap((o) => o.items.map((item) => item.product_id)))] },
  });
  const pieces = new Map((products as ViewPiece[]).map((piece) => [piece.id, piece]));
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
        pieces: inBagOrder(order.items).map((item) => {
          const piece = pieces.get(item.product_id);
          const { title, thumbnail, options, customSize } = pieceShown(item, piece);
          // A choice deleted since is still made as it was ordered.
          const gone = piece?.variants.some(({ id }) => id === item.variant_id) !== true;
          return {
            photo: thumbnail,
            name: title,
            options: gone ? [{ name: "Choice", value: item.variant_title as string }] : options,
            customSize,
            quantity: item.quantity,
            madeToOrder: (told.get(item.id) as Told).madeToOrder,
          };
        }),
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
  if (rows.length === 0) return [];
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order_progress",
    fields: ["order.id"],
    filters: { id: rows.map(({ id }) => id) },
  });
  // A row is made a moment before it is linked to its order.
  const ids = (data as { order?: { id: string } | null }[]).flatMap(({ order }) =>
    order ? [order.id] : [],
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
