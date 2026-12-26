// The storefront's server asking the backend about consultations (feature 005,
// contracts/store-api.md "Consultations"): the times it offers, and a booking.
import type { Locale } from "@/i18n/locales";
import { codeOf, send, TRY_AGAIN } from "@/lib/bag/backend";
import { type Booking, type BookingDay, parseDays } from "./schema";

/** Why not: the backend's code, or "try_again"; for a time that became full, the times as they are. */
export interface Refused {
  refused: string;
  status: number;
  days?: BookingDay[];
}

/** The days and times offered; null when the backend could not say. */
export async function readTimes(locale: Locale): Promise<BookingDay[] | null> {
  const reply = await send("/store/consultations/times", "GET", locale);
  return reply?.status === 200 ? parseDays(reply.answer) : null;
}

/**
 * How long keeping a booking may take: longer than other calls, as one given up on too soon would be
 * kept while the visitor is told that it was not.
 */
const BOOKING_WAIT_MS = 10_000;

/**
 * Keeps a booking, in the page's language. `client` is the visitor's address, for the limit per
 * address. Only a booking the backend says it kept is "done" (FR-022).
 */
export async function book(
  booking: Booking,
  locale: Locale,
  client: string | null,
): Promise<"done" | Refused> {
  const reply = await send(
    "/store/consultations",
    "POST",
    locale,
    { ...booking, locale },
    client === null ? {} : { "x-forwarded-for": client },
    BOOKING_WAIT_MS,
  );
  if (reply?.status === 201) return "done";
  if (reply === null || reply.status < 400 || reply.status >= 500) return TRY_AGAIN;
  const days = parseDays(reply.answer);
  return { refused: codeOf(reply), status: reply.status, ...(days === null ? {} : { days }) };
}
