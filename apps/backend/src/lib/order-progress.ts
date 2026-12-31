// An order's progress (feature 005, data-model.md D37 and D39): its row, what the customer was told of
// each piece when they ordered it, and its moves. An order from before has no row and shows as Placed
// until its first move, and its lines are read the old way, from today's product and stock.
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  generateEntityId,
  getVariantAvailability,
  Modules,
} from "@medusajs/framework/utils";
import { ORDER_PROGRESS_MODULE } from "../modules/order-progress";
import type OrderProgressModuleService from "../modules/order-progress/service";
import { teamChanges } from "../workflows/team-change";
import { madeToOrder } from "./bag-check";
import type { PlanRecord } from "./delivery-plan";
import { dueDayOf, type Stage, type Told } from "./order-stages";
import type { OrderRecord } from "./order-view";

export interface ProgressRecord extends PlanRecord {
  id: string;
  stage: Stage;
  production_started: boolean;
  has_made_to_order: boolean;
  /** YYYY-MM-DD in Egypt; null when nothing is made to order. */
  due_day: string | null;
  open: boolean;
}

export const PROGRESS_FIELDS = [
  "order_progress.id",
  "order_progress.stage",
  "order_progress.production_started",
  "order_progress.has_made_to_order",
  "order_progress.due_day",
  "order_progress.open",
  "order_progress.delivery_day",
  "order_progress.delivery_from",
  "order_progress.delivery_to",
  "order_progress.carrier",
  "order_progress.delivery_note",
  "order_progress.courier_name",
  "order_progress.courier_link",
];

export const progressService = (container: MedusaContainer) =>
  container.resolve<OrderProgressModuleService>(ORDER_PROGRESS_MODULE);

/** The orders these rows are beside. */
export async function ordersOfRows(container: MedusaContainer, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order_progress",
    fields: ["order.id"],
    filters: { id: ids },
  });
  // A row is made a moment before it is linked to its order.
  return (data as { order?: { id: string } | null }[]).flatMap(({ order }) =>
    order ? [order.id] : [],
  );
}

/** What reading a line needs of its order. */
export type ToldOrder = Pick<OrderRecord, "id" | "created_at" | "sales_channel_id" | "items">;

/** Keeps what the shopper is told of each piece on the bag's lines; Medusa copies it to the order. */
export async function rememberTold(
  container: MedusaContainer,
  cartId: string,
  told: Record<string, Told>,
): Promise<void> {
  const carts = container.resolve(Modules.CART);
  const lines = await carts.listLineItems(
    { cart_id: cartId },
    { select: ["id", "metadata"], take: null },
  );
  await carts.updateLineItems(
    lines.map(({ id, metadata }) => {
      // The bag was checked under its lock, so each of its lines is there.
      const { madeToOrder, leadTimeWeeks } = told[id] as Told;
      return {
        id,
        metadata: { ...metadata, made_to_order: madeToOrder, lead_time_weeks: leadTimeWeeks },
      };
    }),
  );
}

type Item = ToldOrder["items"][number];

function keptOn({ metadata }: Item): Told | null {
  if (typeof metadata?.made_to_order !== "boolean") return null;
  return {
    madeToOrder: metadata.made_to_order,
    leadTimeWeeks: metadata.lead_time_weeks as number | null,
  };
}

/** By line id, what the customer was told of each piece of the order. */
export async function toldOf(
  container: MedusaContainer,
  order: ToldOrder,
): Promise<Map<string, Told>> {
  const kept = order.items.map((item) => [item, keptOn(item)] as const);
  const before = kept.flatMap(([item, told]) => (told === null ? [item] : []));
  const read = before.length === 0 ? null : await toldBefore(container, order, before);
  return new Map(kept.map(([item, told]) => [item.id, told ?? (read?.get(item.id) as Told)]));
}

interface TrackedProduct {
  id: string;
  product_detail?: { lead_time_weeks: number | null } | null;
  variants: { id: string; manage_inventory: boolean }[];
}

/**
 * Lines ordered before this was kept: made to order is a custom size, a choice whose stock is not
 * tracked, or one whose stock did not cover it, by today's stock with the line's own pieces added.
 */
async function toldBefore(
  container: MedusaContainer,
  order: ToldOrder,
  items: Item[],
): Promise<Map<string, Told>> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "product_detail.lead_time_weeks", "variants.id", "variants.manage_inventory"],
    filters: { id: [...new Set(items.map((item) => item.product_id))] },
  });
  const products = new Map((data as TrackedProduct[]).map((product) => [product.id, product]));
  const tracked = items.filter(
    (item) =>
      products.get(item.product_id)?.variants.find(({ id }) => id === item.variant_id)
        ?.manage_inventory === true,
  );
  const available =
    tracked.length === 0
      ? {}
      : await getVariantAvailability(query, {
          variant_ids: tracked.map((item) => item.variant_id),
          sales_channel_id: order.sales_channel_id,
        });
  return new Map(
    items.map((item) => {
      const now = available[item.variant_id]?.availability;
      const made = madeToOrder(
        {
          id: item.id,
          variantId: item.variant_id,
          quantity: item.quantity,
          unitPrice: item.unit_price,
          metadata: item.metadata,
        },
        { tracked: now !== undefined, backorder: true, available: (now ?? 0) + item.quantity },
      );
      const weeks = products.get(item.product_id)?.product_detail?.lead_time_weeks ?? null;
      return [item.id, { madeToOrder: made, leadTimeWeeks: made ? weeks : null }];
    }),
  );
}

/** The lines that keep nothing yet of what they are. */
const freshOf = (order: ToldOrder) => order.items.filter((item) => keptOn(item) === null);

/**
 * Keeps on its lines what is read the old way, so that it no longer changes with the stock: `told` is
 * what all of its lines are.
 */
async function keepTold(
  container: MedusaContainer,
  order: ToldOrder,
  told: Map<string, Told>,
): Promise<void> {
  const fresh = freshOf(order);
  if (fresh.length === 0) return;
  await container.resolve(Modules.ORDER).updateOrderLineItems(
    fresh.map(({ id, metadata }) => {
      const { madeToOrder, leadTimeWeeks } = told.get(id) as Told;
      return {
        selector: { id },
        data: {
          metadata: { ...metadata, made_to_order: madeToOrder, lead_time_weeks: leadTimeWeeks },
        },
      };
    }),
  );
}

/**
 * Starts the order's row, linked to it, with what a first move or delivery plan sets on it. Answers its
 * id, for the caller to take back.
 */
export async function startProgress(
  container: MedusaContainer,
  order: ToldOrder,
  set?: { stage: Stage; production_started: boolean } | PlanRecord,
): Promise<string> {
  const kinds = await toldOf(container, order);
  await keepTold(container, order, kinds);
  const told = [...kinds.values()];
  const id = generateEntityId(undefined, "oprog");
  await progressService(container).createOrderProgresses({
    id,
    has_made_to_order: told.some(({ madeToOrder }) => madeToOrder),
    due_day: dueDayOf(new Date(order.created_at), told),
    ...set,
  });
  try {
    await container.resolve(ContainerRegistrationKeys.LINK).create({
      [Modules.ORDER]: { order_id: order.id },
      [ORDER_PROGRESS_MODULE]: { order_progress_id: id },
    });
  } catch (error) {
    // A step that fails here has nothing to undo yet: no row is left without its order.
    await progressService(container).deleteOrderProgresses(id);
    throw error;
  }
  return id;
}

/**
 * After the Owner changed an order's pieces with Medusa's "Edit order": what a new piece is, and with
 * it whether there is something to make and by when. A piece added later counts from today. An order
 * from before the stages has no row to correct. The row goes first: a line that already keeps what it is
 * no longer counts as added, were the row to fail and the event to come again.
 */
export async function piecesChanged(
  container: MedusaContainer,
  order: ToldOrder & Pick<OrderRecord, "order_progress">,
): Promise<void> {
  const row = order.order_progress ?? null;
  if (row === null) return;
  const left = { ...order, items: order.items.filter(({ quantity }) => quantity > 0) };
  const told = await toldOf(container, left);
  const fresh = freshOf(left).map(({ id }) => told.get(id) as Told);
  const made = [...told.values()].some(({ madeToOrder }) => madeToOrder);
  const days = [row.due_day, dueDayOf(new Date(), fresh)].filter((day) => day !== null);
  await progressService(container).updateOrderProgresses({
    id: row.id,
    has_made_to_order: made,
    due_day: made ? (days.sort().at(-1) ?? null) : null,
  });
  await keepTold(container, left, told);
}

export async function dropProgress(
  container: MedusaContainer,
  { orderId, id }: { orderId: string; id: string },
): Promise<void> {
  await container.resolve(ContainerRegistrationKeys.LINK).dismiss({
    [Modules.ORDER]: { order_id: orderId },
    [ORDER_PROGRESS_MODULE]: { order_progress_id: id },
  });
  await progressService(container).deleteOrderProgresses(id);
}

/** Production started once, also if the order was moved back since (docs/decisions.md, Orders 11). */
export const productionStarted = ({ order_progress }: Pick<OrderRecord, "order_progress">) =>
  order_progress?.production_started === true;

export interface Move {
  from: string;
  to: string;
  at: string;
  /** The person's user id. */
  by: string | null;
}

/** What the team did on the order of these kinds, oldest first (data-model.md D38). */
export async function changesOf(container: MedusaContainer, orderId: string, actions: string[]) {
  const lines = await teamChanges(container).listTeamChanges(
    { what: "order", about: orderId, action: actions },
    { order: { created_at: "ASC", id: "ASC" }, take: null },
  );
  return lines.map(({ id, action, from, to, by, created_at }) => ({
    ...{ id, action, from, to, by },
    at: new Date(created_at).toISOString(),
  }));
}

/** The order's moves, oldest first. */
export const movesMade = async (container: MedusaContainer, orderId: string): Promise<Move[]> =>
  (await changesOf(container, orderId, ["stage"])) as Move[];
