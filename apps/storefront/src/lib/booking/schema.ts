// The days and times a consultation can be booked on (feature 005, research R7), as the backend
// offers them: it alone says which are full. Shared by the storefront's server and the drawer.
import { z } from "zod";

const daysSchema = z
  .array(
    z.object({
      day: z.iso.date(),
      times: z.array(z.object({ time: z.string().regex(/^\d\d:\d\d$/), full: z.boolean() })).min(1),
    }),
  )
  .min(1);

export type BookingDay = z.infer<typeof daysSchema>[number];

/** The days of an answer `{ days }`; null when it has none that can be shown. */
export const parseDays = (answer: unknown): BookingDay[] | null =>
  z.object({ days: daysSchema }).safeParse(answer).data?.days ?? null;

/** What the drawer sends, checked in full by the backend. */
export const bookingSchema = z.object({
  place: z.enum(["showroom", "home", "video"]),
  plan: z.enum(["piece", "room", "home"]),
  day: z.string().max(10),
  time: z.string().max(5),
  name: z.string().max(100),
  /** With its country code: "+201012345678". */
  mobile: z.string().max(30),
  email: z.string().max(254),
  note: z.string().max(1_000),
});
export type Booking = z.infer<typeof bookingSchema>;
export type Place = Booking["place"];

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
