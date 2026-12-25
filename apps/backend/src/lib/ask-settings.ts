// What the team asks for by default and how long a payment link works (feature 004, data-model.md
// D34), set on the "Casamia settings" panel and kept in `Store.metadata`: empty means 30% and 7
// days. Without the shop's texts, as the workflows load it.
import { endOfEgyptDay, egyptDay, lastEgyptDay } from "./egypt-days";

export { DEFAULT_SHARE_PERCENT } from "./order-money";
export const DEFAULT_LINK_DAYS = 7;

const whole = (value: unknown, most: number): number | null =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= most
    ? (value as number)
    : null;

/** The two settings as the owner set them; null for one left empty. */
export function askSettingsOf(metadata: Record<string, unknown> | null) {
  return {
    sharePercent: whole(metadata?.payment_share_percent, 100),
    linkDays: whole(metadata?.payment_link_days, 30),
  };
}

const DAY_MS = 24 * 3_600_000;

/** When a link made now ends: the end, in Egypt, of the day `days` days from today. */
export function linkEnd(days: number, now = new Date()): Date {
  const last = new Date(Date.parse(egyptDay(now)) + days * DAY_MS).toISOString().slice(0, 10);
  return endOfEgyptDay(last);
}

/** The last day a link works, YYYY-MM-DD, Egypt time: what the customer and the team read. */
export const lastDayOf = (expiresAt: string | Date): string => lastEgyptDay(new Date(expiresAt));
