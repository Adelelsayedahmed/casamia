// The day and time of a consultation as an email writes them (feature 005 phase 4): "Sunday 10
// January, 3 pm" / "الأحد 10 يناير، الساعة 3 مساءً", as the booking drawer does.
import { customerText, dayMonth, type Locale } from "./format";

const WEEKDAY: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }),
  ar: new Intl.DateTimeFormat("ar-EG-u-nu-latn", { weekday: "long", timeZone: "UTC" }),
};

/** "Sunday 10 January": of a day such as "2027-01-10". */
export const longDay = (day: string, locale: Locale): string =>
  `${WEEKDAY[locale].format(new Date(day))} ${dayMonth(day, locale)}`;

/** "3 pm" / "3 مساءً": of a time on the hour such as "15:00". */
export function hourText(time: string, locale: Locale): string {
  const hour = Number(time.slice(0, 2));
  return customerText(locale)(`consultation.${hour < 12 ? "am" : "pm"}`, {
    clock: String(hour % 12 || 12),
  });
}

/** Both: "Sunday 10 January, 3 pm". */
export const slotText = ({ day, time }: { day: string; time: string }, locale: Locale): string =>
  customerText(locale)("consultation.slot", {
    day: longDay(day, locale),
    time: hourText(time, locale),
  });
