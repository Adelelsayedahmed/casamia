// An order's stage as the team sees it (feature 005, contracts/admin-api.md "Stages"): where it stands,
// what it needs, whether it is late, and its history with who did what.
import type { INotificationModuleService, MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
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

/** The email about each step, by its template (contracts/emails.md). */
const EMAILS: Record<string, string> = {
  "order-placed": "placed",
  "order-in-production": "in_production",
  "order-ready": "ready",
  "order-delivered": "delivered",
  "order-cancelled": "cancelled",
};

/** The steps the customer got an email about, and when it went: one that failed first went later. */
async function emailsSent(container: MedusaContainer, orderId: string) {
  const sent = await container.resolve(Modules.NOTIFICATION).listNotifications(
    // Medusa's filter type leaves out `status`, which its notification model holds and filters on.
    { resource_id: orderId, template: Object.keys(EMAILS), status: "success" } as Parameters<
      INotificationModuleService["listNotifications"]
    >[0],
    { select: ["template", "updated_at"], take: null },
  );
  return (sent as unknown as { template: string; updated_at: Date }[]).map(
    ({ template, updated_at }) => ({
      to: EMAILS[template] as string,
      at: new Date(updated_at).toISOString(),
    }),
  );
}

export interface TimelineLine {
  from: string | null;
  to: string;
  at: string;
  /** Who did it; null for the customer's own order, or a button of Medusa's. */
  by: string | null;
  /** The customer got an email about it: sent, not only meant to be. */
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
  const placed = { from: null, to: "placed", at: new Date(order.created_at).toISOString() };
  const made = moves.map(({ from, to, at, by }) => ({ from, to, at, by: name(by) }));
  const ended =
    status === "placed" || moves.some(({ to }) => to === status)
      ? []
      : [{ from: null, to: status, at: at as string, by: null }];
  const lines = [{ ...placed, by: null }, ...made, ...ended];
  // The email is about the last time the order got there before it went; it is placed and it ends once.
  const told = (await emailsSent(container, order.id)).map((email) => {
    const there = lines.filter(
      ({ from, to }) => to === email.to && (from === null || isForward(from, to)),
    );
    return there.findLast(({ at }) => at <= email.at) ?? there.at(-1);
  });
  return lines.map((line) => ({ ...line, told: told.includes(line) }));
}
