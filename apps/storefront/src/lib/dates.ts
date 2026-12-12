// "Which day is it" in Egypt time (research R13): the sale shows through its whole end date and
// is gone from 00:00 the next day, Egypt time (FR-029). The clock is passed in, so tests can fix it.
// "Africa/Cairo" is only the time zone's identifier here, never brand copy.
import type { Locale } from "@/i18n/locales";

export const EGYPT_TIME_ZONE = "Africa/Cairo";

// en-CA writes dates as YYYY-MM-DD.
const egyptDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: EGYPT_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Egypt as "YYYY-MM-DD". */
export function egyptToday(now: Date): string {
  return egyptDay.format(now);
}

/** Whether a sale with this last day (or no end date) still shows at this moment. */
export function saleShowing(endDate: string | null, now: Date): boolean {
  return endDate === null || egyptToday(now) <= endDate;
}

// Day and month, with Western digits in both languages, like prices (FR-019).
const dayMonth: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }),
  ar: new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }),
};

/** A "YYYY-MM-DD" day as words: "31 January" / "31 يناير". */
export function formatDay(day: string, locale: Locale): string {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  return dayMonth[locale].format(new Date(Date.UTC(year, month - 1, date)));
}

// Booking a consultation (FR-033, data-model.md Consultation request): the next 12 days from
// tomorrow, Egypt time, without Fridays (the showroom opens Saturday to Thursday), and five times.
const BOOKING_DAYS = 12;
const FRIDAY = 5;

export const bookingTimes = ["11:00", "13:00", "15:00", "17:00", "19:00"] as const;

/** Twelve days, so always at least two (the drawer starts on the second). */
export type BookingDays = [string, string, ...string[]];

/** The days a consultation can be booked on, as "YYYY-MM-DD", from tomorrow in Egypt. */
export function bookingDays(now: Date): BookingDays {
  const [year, month, date] = egyptToday(now).split("-").map(Number) as [number, number, number];
  const days: string[] = [];
  for (let ahead = 1; days.length < BOOKING_DAYS; ahead++) {
    const day = new Date(Date.UTC(year, month - 1, date + ahead));
    if (day.getUTCDay() !== FRIDAY) days.push(day.toISOString().slice(0, 10));
  }
  return days as BookingDays;
}

const weekdays: Record<"short" | "long", Record<Locale, Intl.DateTimeFormat>> = {
  short: {
    en: new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }),
    ar: new Intl.DateTimeFormat("ar-EG-u-nu-latn", { weekday: "short", timeZone: "UTC" }),
  },
  long: {
    en: new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }),
    ar: new Intl.DateTimeFormat("ar-EG-u-nu-latn", { weekday: "long", timeZone: "UTC" }),
  },
};

/** The weekday of a "YYYY-MM-DD" day: "Sat" or "Saturday" / "السبت". */
export function formatWeekday(day: string, locale: Locale, width: "short" | "long"): string {
  return weekdays[width][locale].format(new Date(`${day}T00:00:00Z`));
}
