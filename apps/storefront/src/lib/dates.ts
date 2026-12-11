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
