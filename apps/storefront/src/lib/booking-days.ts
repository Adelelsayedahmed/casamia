import type { Locale } from "@/i18n/routing";

/** data-model.md `Booking request.time`. */
export const BOOKING_TIMES = ["11:00", "13:00", "15:00", "17:00", "19:00"] as const;
export const DEFAULT_TIME: (typeof BOOKING_TIMES)[number] = "15:00";

/** data-model.md `Booking request.day`: 12 days from tomorrow, Fridays included. */
export const BOOKING_DAY_COUNT = 12;
export const DEFAULT_DAY_INDEX = 1;

/** Egypt time, a technical setting for dates (not brand copy). */
const ZONE = "Africa/Cairo";

export type BookingDay = {
  /** YYYY-MM-DD in Egypt. */
  iso: string;
  /** Short weekday, e.g. "Sun". */
  weekday: string;
  /** Day of the month, Western digits. */
  day: string;
  /** e.g. "Sun 6 Dec" / "الأحد 6 ديسمبر". */
  label: string;
};

const intlLocale: Record<Locale, string> = { en: "en-GB", ar: "ar-EG-u-nu-latn" };

function egyptDate(now: Date): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { y: get("year"), m: get("month"), d: get("day") };
}

/** The bookable days, computed from `now` in Egypt time. */
export function getBookingDays(now: Date, locale: Locale): BookingDay[] {
  const { y, m, d } = egyptDate(now);
  const tag = intlLocale[locale];
  // Noon UTC on each calendar day, formatted in UTC, so the date never shifts.
  const fmt = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(tag, { timeZone: "UTC", ...opts });
  const weekdayFmt = fmt({ weekday: "short" });
  const dayFmt = fmt({ day: "numeric" });
  const monthFmt = fmt({ month: "short" });

  return Array.from({ length: BOOKING_DAY_COUNT }, (_, i) => {
    const date = new Date(Date.UTC(y, m - 1, d + 1 + i, 12));
    const weekday = weekdayFmt.format(date);
    const day = dayFmt.format(date);
    return {
      iso: date.toISOString().slice(0, 10),
      weekday,
      day,
      label: `${weekday} ${day} ${monthFmt.format(date)}`,
    };
  });
}
