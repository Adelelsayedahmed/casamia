// When an order is delivered and by whom (feature 005, FR-008 to FR-012, data-model.md D37 and
// "Validation rules"): the day the team agreed with the customer, the hours if any, who brings it, and
// a note only the team sees. Pure: also read by the back office's pages, which run in the browser.
import { egyptDay } from "./egypt-days";

/** Who brings it: Casamia's own team, a freight company, or a courier, who has a name and a link. */
export const CARRIERS = ["casamia", "freight", "courier"] as const;
export type Carrier = (typeof CARRIERS)[number];

/** The most characters of each text; the database keeps to them too. */
export const MOST = { note: 500, courierName: 100, courierLink: 500 } as const;

/** The furthest day the team can agree on: a year from today. */
export const lastDay = (now: Date): string => egyptDay(new Date(now.getTime() + 365 * 86_400_000));

/** A day in Egypt, YYYY-MM-DD, and the hours of it, HH:MM, both or neither. */
export interface Slot {
  day: string;
  from: string | null;
  to: string | null;
}

export interface DeliveryPlan extends Slot {
  carrier: Carrier | null;
  note: string | null;
  courierName: string | null;
  courierLink: string | null;
}

/** The plan as its row holds it. */
export interface PlanRecord {
  delivery_day: string | null;
  delivery_from: string | null;
  delivery_to: string | null;
  carrier: Carrier | null;
  delivery_note: string | null;
  courier_name: string | null;
  courier_link: string | null;
}

export function planOf(row: PlanRecord | null | undefined): DeliveryPlan | null {
  if (!row || row.delivery_day === null) return null;
  return {
    ...{ day: row.delivery_day, from: row.delivery_from, to: row.delivery_to },
    ...{ carrier: row.carrier, note: row.delivery_note },
    ...{ courierName: row.courier_name, courierLink: row.courier_link },
  };
}

/** The row's fields of a plan; all of them empty without one. */
export const recordOf = (plan: DeliveryPlan | null): PlanRecord => ({
  ...{ delivery_day: plan?.day ?? null, delivery_from: plan?.from ?? null },
  ...{ delivery_to: plan?.to ?? null, carrier: plan?.carrier ?? null },
  ...{ delivery_note: plan?.note ?? null, courier_name: plan?.courierName ?? null },
  courier_link: plan?.courierLink ?? null,
});

/** "2027-01-06 10:00-14:00", or the day alone: how the history keeps it. */
export const slotText = ({ day, from, to }: Slot): string =>
  from === null || to === null ? day : `${day} ${from}-${to}`;

/** The day and hours of a line of the history; null for none. */
export function slotOf(text: string | null): Slot | null {
  if (text === null) return null;
  const [day, hours] = text.split(" ") as [string, string?];
  const [from = null, to = null] = hours?.split("-") ?? [];
  return { day, from, to };
}

/** Actions of the history: a day or hours set, changed or removed; and anything else of the plan. */
export const DAY_SET = "delivery_day";
export const DETAILS_SET = "delivery_details";

/** The plan's day and hours as the history keeps them; null without a plan. */
export const planText = (plan: DeliveryPlan | null) => (plan === null ? null : slotText(plan));

/** Whether the day or the hours differ: what the customer is told of (FR-012). */
export const isNewSlot = (before: DeliveryPlan | null, after: DeliveryPlan | null): boolean =>
  planText(before) !== planText(after);
