// The booking drawer's days and times (FR-033, as in the mockup): a row of day chips, each with
// its weekday and date, that scrolls sideways on narrow screens, then the five times. Each day is
// named in full for screen readers ("Sunday 13 December").
import { useLocale, useTranslations } from "next-intl";
import { bookingTimes, formatDay, formatWeekday } from "@/lib/dates";
import { chip, Choices } from "./fields";

interface Props {
  days: string[];
  day: string;
  time: string;
  onDay: (day: string) => void;
  onTime: (time: string) => void;
}

export function DayPicker({ days, day, time, onDay, onTime }: Props) {
  const t = useTranslations("booking");
  const locale = useLocale();
  return (
    <>
      <Choices
        legend={t("day")}
        group="day"
        value={day}
        onChange={onDay}
        className="-m-1 mb-2 flex gap-2 overflow-x-auto p-1 [scrollbar-width:none]"
        choices={days.map((d) => ({
          value: d,
          name: `${formatWeekday(d, locale, "long")} ${formatDay(d, locale)}`,
          label: (
            <span className={`${chip} w-[62px] shrink-0 py-3 text-center`}>
              <span className="block text-[11px] tracking-[.08em] text-mute uppercase group-has-checked:text-paper/70">
                {formatWeekday(d, locale, "short")}
              </span>
              <span className="mt-[3px] block font-serif text-2xl leading-[1.1]">
                {Number(d.slice(8))}
              </span>
            </span>
          ),
        }))}
      />
      <Choices
        legend={t("time")}
        hideLegend
        group="time"
        value={time}
        onChange={onTime}
        className="grid grid-cols-5 gap-2"
        choices={bookingTimes.map((slot) => ({
          value: slot,
          label: <span className={`${chip} py-2.5 text-center text-[13.5px]`}>{slot}</span>,
        }))}
      />
    </>
  );
}
