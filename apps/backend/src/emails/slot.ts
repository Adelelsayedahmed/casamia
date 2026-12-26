// Days and times as the customer emails write them (feature 005): "Wednesday 6 January", "between 10 am
// and 2 pm" / "الأربعاء 6 يناير"، "بين 10 صباحًا و2 مساءً", as the site does; and a consultation's day
// and time, "Sunday 10 January, 3 pm" / "الأحد 10 يناير، الساعة 3 مساءً", as the booking drawer does.
import { customerText, dayMonth, type Locale } from "./format";

const WEEKDAY: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }),
  ar: new Intl.DateTimeFormat("ar-EG-u-nu-latn", { weekday: "long", timeZone: "UTC" }),
};

/** "Wednesday 6 January": of a day such as "2027-01-06". */
export const longDay = (day: string, locale: Locale): string =>
  `${WEEKDAY[locale].format(new Date(day))} ${dayMonth(day, locale)}`;

/** "3 pm", "9:30 am" / "3 مساءً": of a time such as "15:00"; minutes only when there are any. */
export function timeText(time: string, locale: Locale): string {
  const [hours, minutes] = time.split(":") as [string, string];
  const hour = Number(hours);
  return customerText(locale)(`common.${hour < 12 ? "am" : "pm"}`, {
    clock: `${String(hour % 12 || 12)}${minutes === "00" ? "" : `:${minutes}`}`,
  });
}

/** A consultation's day and time: "Sunday 10 January, 3 pm". */
export const slotText = ({ day, time }: { day: string; time: string }, locale: Locale): string =>
  customerText(locale)("consultation.slot", {
    day: longDay(day, locale),
    time: timeText(time, locale),
  });
