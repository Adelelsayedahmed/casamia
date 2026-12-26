// An order's stage as the team sees it (feature 005, contracts/admin-api.md "Stages"): where it stands,
// what it needs, whether it is late, and its history with who did what.
import type { INotificationModuleService, MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { egyptDay } from "./egypt-days";
import { DAY_SET, slotOf, type Slot } from "./delivery-plan";
import { changesOf, toldOf } from "./order-progress";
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

/** The emails that went, by their template and when: one that failed first went later. */
async function emailsSent(container: MedusaContainer, orderId: string) {
  const sent = await container.resolve(Modules.NOTIFICATION).listNotifications(
    // Medusa's filter type leaves out `status`, which its notification model holds and filters on.
    {
      resource_id: orderId,
      template: [...Object.keys(EMAILS), "delivery-day"],
      status: "success",
    } as Parameters<INotificationModuleService["listNotifications"]>[0],
    { select: ["template", "data", "updated_at"], take: null },
  );
  type Sent = { template: string; data: { change_id?: string } | null; updated_at: Date };
  return (sent as unknown as Sent[]).map(({ template, data, updated_at }) => ({
    to: EMAILS[template],
    changeId: data?.change_id,
    at: new Date(updated_at).toISOString(),
  }));
}

export interface TimelineLine {
  from: string | null;
  to: string;
  at: string;
  /** Who did it; null for the customer's own order, or a button of Medusa's. */
  by: string | null;
  /** The customer got an email about it: sent, not only meant to be. */
  told: boolean;
  /** For a delivery day (`to` is "delivery_day"): the day and hours set; null when it was removed. */
  slot?: Slot | null;
}

/** From placed to now, oldest first (FR-002): every move and delivery day, with who and when. */
export async function timelineOf(
  container: MedusaContainer,
  order: OrderRecord,
): Promise<TimelineLine[]> {
  const changes = await changesOf(container, order.id, ["stage", DAY_SET]);
  const name = await namesOf(
    container,
    changes.map(({ by }) => by),
  );
  const { status, at } = orderStatus(order);
  const placed = { from: null, to: "placed", at: new Date(order.created_at).toISOString() };
  const made = changes.map(({ action, from, to, at, by }) =>
    action === DAY_SET
      ? { from: null, to: DAY_SET, at, by: name(by), slot: slotOf(to) }
      : // A move is always from one stage to another.
        { from: from as string, to: to as string, at, by: name(by) },
  );
  const ended =
    status === "placed" || made.some(({ to }) => to === status)
      ? []
      : [{ from: null, to: status, at: at as string, by: null }];
  const lines = [{ ...placed, by: null }, ...made, ...ended];
  const told = (await emailsSent(container, order.id)).map((email) => {
    // A delivery day's names its line.
    if (email.to === undefined) {
      return lines[1 + changes.findIndex(({ id }) => id === email.changeId)];
    }
    // A stage's is about the last time the order got there before it went; it is placed and it ends once.
    const there = lines.filter(
      ({ from, to }) => to === email.to && (from === null || isForward(from, to)),
    );
    return there.findLast(({ at }) => at <= email.at) ?? there.at(-1);
  });
  return lines.map((line) => ({ ...line, told: told.includes(line) }));
}
