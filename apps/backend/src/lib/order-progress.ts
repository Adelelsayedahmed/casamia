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
import { dueDayOf, type Stage, type Told } from "./order-stages";
import type { OrderRecord } from "./order-view";

export interface ProgressRecord {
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
];

export const progressService = (container: MedusaContainer) =>
  container.resolve<OrderProgressModuleService>(ORDER_PROGRESS_MODULE);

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

/** Starts the order's row, linked to it. Answers its id, for the caller to take back. */
export async function startProgress(
  container: MedusaContainer,
  order: ToldOrder,
  move?: { stage: Stage; production_started: boolean },
): Promise<string> {
  const told = [...(await toldOf(container, order)).values()];
  const id = generateEntityId(undefined, "oprog");
  await progressService(container).createOrderProgresses({
    id,
    has_made_to_order: told.some(({ madeToOrder }) => madeToOrder),
    due_day: dueDayOf(new Date(order.created_at), told),
    ...move,
  });
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [Modules.ORDER]: { order_id: order.id },
    [ORDER_PROGRESS_MODULE]: { order_progress_id: id },
  });
  return id;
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

/** The order's moves, oldest first (data-model.md D38). */
export async function movesMade(container: MedusaContainer, orderId: string): Promise<Move[]> {
  const lines = await teamChanges(container).listTeamChanges(
    { what: "order", about: orderId, action: "stage" },
    { order: { created_at: "ASC", id: "ASC" }, take: null },
  );
  return lines.map(({ from, to, by, created_at }) => ({
    from: from as string,
    to: to as string,
    at: new Date(created_at).toISOString(),
    by,
  }));
}
