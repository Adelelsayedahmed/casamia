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

// Day, month and year in Egypt, with Western digits in both languages, like prices (FR-019).
const fullDay: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: EGYPT_TIME_ZONE }),
  ar: new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "long", timeZone: EGYPT_TIME_ZONE }),
};

/**
 * The day a review was written (FR-046) or an order placed (FR-034), in Egypt: "13 November 2026" /
 * "13 نوفمبر 2026".
 */
export function reviewDate(iso: string, locale: Locale): string {
  return fullDay[locale].format(new Date(iso));
}

// Until when a bag is kept while its payment is open (feature 004): a 24-hour clock in Egypt, with
// Western digits in both languages.
const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: EGYPT_TIME_ZONE,
});

/** "14:32", Egypt time, the same in both languages. */
export function clockTime(iso: string): string {
  return clock.format(new Date(iso));
}

// A payment's day (feature 004), in Egypt, with Western digits, like prices (FR-019).
const paidDays: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: EGYPT_TIME_ZONE,
  }),
  ar: new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: EGYPT_TIME_ZONE,
  }),
};

/** "24 Dec 2026" / "24 ديسمبر 2026": the day of a payment, from a moment or a "YYYY-MM-DD" day. */
export function paymentDay(iso: string, locale: Locale): string {
  return paidDays[locale].format(new Date(iso));
}

// An order's status line and notes (FR-024): day and month in Egypt, with Western digits.
const inEgypt = (month: "short" | "long") => ({
  en: new Intl.DateTimeFormat("en-GB", { day: "numeric", month, timeZone: EGYPT_TIME_ZONE }),
  ar: new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    day: "numeric",
    month,
    timeZone: EGYPT_TIME_ZONE,
  }),
});
const shortDays = inEgypt("short");
const longDays = inEgypt("long");

/** "22 Dec" / "22 ديسمبر", for the status line. */
export function shortDay(iso: string, locale: Locale): string {
  return shortDays[locale].format(new Date(iso));
}

/** "23 December" / "23 ديسمبر", for the notes under it. */
export function dayAndMonth(iso: string, locale: Locale): string {
  return longDays[locale].format(new Date(iso));
}

// Booking a consultation (FR-033, data-model.md Consultation request): the next 14 days from
// tomorrow, Egypt time, Fridays included (the showroom opens seven days a week), shown as two
// full weeks, and five times (Adel, 13 Dec 2026).
const BOOKING_DAYS = 14;

export const bookingTimes = ["11:00", "13:00", "15:00", "17:00", "19:00"] as const;

/** Fourteen days, so always at least two (the drawer starts on the second). */
export type BookingDays = [string, string, ...string[]];

/** The days a consultation can be booked on, as "YYYY-MM-DD", from tomorrow in Egypt. */
export function bookingDays(now: Date): BookingDays {
  const [year, month, date] = egyptToday(now).split("-").map(Number) as [number, number, number];
  const days: string[] = [];
  for (let ahead = 1; ahead <= BOOKING_DAYS; ahead++) {
    days.push(new Date(Date.UTC(year, month - 1, date + ahead)).toISOString().slice(0, 10));
  }
  return days as BookingDays;
}

const dayPeriod: Record<Locale, [string, string]> = {
  en: ["am", "pm"],
  ar: ["صباحًا", "مساءً"],
};

/**
 * A time ("15:00", "9:30") as the visitor reads it, like the showroom's hours: "3 pm", "9:30 am" /
 * "3 مساءً" (Adel, 13 Dec 2026); minutes only when there are any, midnight and noon as 12. The time
 * itself stays "15:00".
 */
export function formatTime(time: string, locale: Locale): string {
  const hour = Number(time.slice(0, -3));
  const minutes = time.slice(-2);
  const clock = `${String(hour % 12 || 12)}${minutes === "00" ? "" : `:${minutes}`}`;
  return `${clock} ${dayPeriod[locale][hour < 12 ? 0 : 1]}`;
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
