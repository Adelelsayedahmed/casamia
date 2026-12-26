// Which days and times of those offered can be picked in the booking drawer (feature 005, FR-026).
import type { BookingDay } from "./schema";

/** A day and a time to book; no time while none is picked. */
export interface Slot {
  day: string;
  time: string | null;
}

const isOpen = ({ full }: { full: boolean }) => !full;

/** Whether a day has no time left. */
export const isFull = ({ times }: BookingDay): boolean => !times.some(isOpen);

/** The time as it is on this day, or none when it is full there. */
export const openAt = (days: BookingDay[], day: string, time: string | null): string | null =>
  days.find((one) => one.day === day)?.times.find((one) => one.time === time && isOpen(one))
    ?.time ?? null;

/**
 * What is picked to start with: the second day offered at 3 pm, as in the mockup, so a visitor only
 * has to type a name and a mobile (001 SC-012); where that is full, the next day with a time left,
 * at 3 pm if it can. With every time full, the first day and no time.
 */
export function startWith(days: BookingDay[]): Slot {
  const first = days[0] as BookingDay;
  const day = [...days.slice(1), first].find((one) => !isFull(one));
  if (day === undefined) return { day: first.day, time: null };
  const open = day.times.filter(isOpen).map(({ time }) => time);
  return { day: day.day, time: open.includes("15:00") ? "15:00" : (open[0] as string) };
}
