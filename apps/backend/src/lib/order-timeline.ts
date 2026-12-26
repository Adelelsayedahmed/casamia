// An order's stage as the team sees it (feature 005, contracts/admin-api.md "Stages"): where it stands,
// what it needs, whether it is late, and its history with who did what.
import type { MedusaContainer } from "@medusajs/framework/types";
import { egyptDay } from "./egypt-days";
import { movesMade, toldOf } from "./order-progress";
import { dueDayOf, isForward, isLate, type ShownStage } from "./order-stages";
import { type OrderRecord, orderStatus } from "./order-view";
import { namesOf } from "./who";

/** Whether anything on it is made to order, and its due day. */
export async function whatItNeeds(container: MedusaContainer, order: OrderRecord) {
  const row = order.order_progress ?? null;
  if (row !== null) return { hasMadeToOrder: row.has_made_to_order, dueDay: row.due_day };
  const told = [...(await toldOf(container, order)).values()];
  return {
    hasMadeToOrder: told.some(({ madeToOrder }) => madeToOrder),
    dueDay: dueDayOf(new Date(order.created_at), told),
  };
}

export const lateNow = (stage: ShownStage, dueDay: string | null) =>
  isLate(stage, dueDay, egyptDay(new Date()));

/** The moves the customer gets an email about, the first time (FR-012; 003's for the last two). */
const ANNOUNCED = ["in_production", "ready", "delivered", "cancelled"];

export interface TimelineLine {
  from: string | null;
  to: string;
  at: string;
  /** Who did it; null for the customer's own order, or a button of Medusa's. */
  by: string | null;
  /** The customer got an email about it. */
  told: boolean;
}

/** From placed to now, oldest first (FR-002): every move, with who made it and when. */
export async function timelineOf(
  container: MedusaContainer,
  order: OrderRecord,
): Promise<TimelineLine[]> {
  const moves = await movesMade(container, order.id);
  const name = await namesOf(
    container,
    moves.map(({ by }) => by),
  );
  const { status, at } = orderStatus(order);
  const announced = new Set<string>();
  const lines = moves.map(({ from, to, at, by }): TimelineLine => {
    const told = isForward(from, to) && ANNOUNCED.includes(to) && !announced.has(to);
    if (told) announced.add(to);
    return { from, to, at, by: name(by), told };
  });
  const ended =
    status === "placed" || moves.some(({ to }) => to === status)
      ? []
      : [{ from: null, to: status, at: at as string, by: null, told: true }];
  const placedAt = new Date(order.created_at).toISOString();
  return [{ from: null, to: "placed", at: placedAt, by: null, told: true }, ...lines, ...ended];
}
