// The days and times of consultations (feature 005, research R7, FR-024, FR-026): which ones the
// site offers, when a time is full, and when a waiting booking is late. A time is full once as many
// bookings are confirmed for it, whatever their places, as the Owner set; a booking only asked for
// closes nothing. Days are Egypt's.
import { type Status, type Time, TIMES } from "../modules/consultation/values";
import { egyptDay } from "./egypt-days";

/** Two full weeks, Fridays included: the showroom opens seven days a week (Adel, 13 Dec 2026). */
const DAYS_OFFERED = 14;
const HOUR = 3_600_000;
const LATE_AFTER = 24 * HOUR;

/** A day and a time: "2027-01-10", "15:00". */
export interface Slot {
  day: string;
  time: string;
}

/** `count` days in a row, YYYY-MM-DD, the first of them `day`. */
export const daysFrom = (day: string, count: number): string[] =>
  Array.from({ length: count }, (_, ahead) =>
    new Date(Date.parse(day) + ahead * 24 * HOUR).toISOString().slice(0, 10),
  );

/** The days a consultation can be booked on: the 14 from tomorrow. */
export const offeredDays = (now = new Date()): string[] =>
  daysFrom(egyptDay(now), DAYS_OFFERED + 1).slice(1);

/** How many can be held at the same time (`Store.metadata.consultations_at_once`): 1 until set. */
export function atOnceOf(metadata: Record<string, unknown> | null): number {
  const value = metadata?.consultations_at_once;
  return Number.isInteger(value) && (value as number) > 0 ? (value as number) : 1;
}

/** How many bookings are confirmed, by day and time. */
export type Confirmed = ReadonlyMap<string, number>;

const keyOf = ({ day, time }: Slot) => `${day} ${time}`;

export function countConfirmed(bookings: Slot[]): Confirmed {
  const counts = new Map<string, number>();
  for (const booking of bookings) {
    counts.set(keyOf(booking), (counts.get(keyOf(booking)) ?? 0) + 1);
  }
  return counts;
}

/** The places left at a time; none, never less, when the number was lowered since. */
export const leftAt = (slot: Slot, confirmed: Confirmed, atOnce: number): number =>
  Math.max(0, atOnce - (confirmed.get(keyOf(slot)) ?? 0));

/** What the site shows: each day with its times, and only whether one is full, never how many. */
export const timesOffered = (
  days: string[],
  confirmed: Confirmed,
  atOnce: number,
): { day: string; times: { time: Time; full: boolean }[] }[] =>
  days.map((day) => ({
    day,
    times: TIMES.map((time) => ({ time, full: leftAt({ day, time }, confirmed, atOnce) === 0 })),
  }));

/** What the team's calendar shows: the places left at each time of each day. */
export const placesLeft = (days: string[], confirmed: Confirmed, atOnce: number) =>
  days.flatMap((day) =>
    TIMES.map((time) => ({ day, time, left: leftAt({ day, time }, confirmed, atOnce) })),
  );

/** Whether a booking still waits after more than a day: "We call you within a day" (FR-024). */
export const isLate = (
  { status, created_at }: { status: Status; created_at: Date | string },
  now = new Date(),
): boolean => status === "waiting" && now.getTime() - new Date(created_at).getTime() > LATE_AFTER;
