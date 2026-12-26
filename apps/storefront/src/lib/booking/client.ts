// The booking's routes as the drawer calls them (feature 005, contracts/routes.md). The storefront's own
// server answers, having checked what the backend said (schema.ts).
import type { Locale } from "@/i18n/locales";
import type { Booking, BookingDay } from "./schema";

/** The days and times offered now; null when the shop could not be reached. */
export async function bookingTimes(locale: Locale): Promise<BookingDay[] | null> {
  try {
    const response = await fetch(`/api/booking/times?locale=${locale}`);
    return response.ok ? ((await response.json()) as { days: BookingDay[] }).days : null;
  } catch {
    return null;
  }
}

/** "done", or the code of what went wrong ("try_again" when the shop could not be reached). */
export interface Sent {
  code: string;
  /** For a time that has just been taken: the times as they are now. */
  days: BookingDay[] | null;
}

/**
 * How long the answer to a booking is waited for, on a connection that was lost say: longer than the
 * storefront's server waits itself (backend.ts), so one that is kept is not said to have failed. The
 * drawer stays open until then.
 */
const ANSWER_WAIT_MS = 15_000;

export async function sendBooking(locale: Locale, booking: Booking): Promise<Sent> {
  try {
    const response = await fetch(`/api/booking?locale=${locale}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(booking),
      signal: AbortSignal.timeout(ANSWER_WAIT_MS),
    });
    if (response.status === 201) return { code: "done", days: null };
    const { error, days } = (await response.json()) as { error: string; days?: BookingDay[] };
    return { code: error, days: days ?? null };
  } catch {
    return { code: "try_again", days: null };
  }
}
