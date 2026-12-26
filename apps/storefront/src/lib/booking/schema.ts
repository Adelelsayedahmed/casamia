// The days and times a consultation can be booked on (feature 005, research R7), as the backend
// offers them, checked by the storefront's server. The drawer takes only the types from here, so the
// checks stay out of the page's code (slots.ts).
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
