// The booking drawer's days and times (FR-033): two full weeks of day chips, seven to a row, each
// with its weekday and date, so each column is one weekday (Adel, 13 Dec 2026, option B: the
// mockup's single sideways row hid most days on a phone); then the five times. Each day is named
// in full for screen readers ("Sunday 13 December"). The days come from the backend (feature 005,
// FR-026): empty chips hold their place until they do; a full time, and a day with none left, is
// crossed out, can't be picked, and is said to be full. Under the times, that they are Egypt's: a
// visitor may be abroad.
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";
import type { BookingDay } from "@/lib/booking/schema";
import { isFull, openAt, type Slot } from "@/lib/booking/slots";
import { formatDay, formatTime, formatWeekday } from "@/lib/dates";
import { Answers, chip, Choices, question } from "./fields";

const DAYS = "mb-2 grid grid-cols-7 gap-2";
const TIMES = "grid grid-cols-5 gap-2";
const crossedOut = "group-has-disabled:text-mute group-has-disabled:line-through";

const DayChip = ({ weekday, date }: { weekday: string; date: string }) => (
  <span className={`${chip} py-3 text-center group-has-disabled:bg-paper2`}>
    <span className="block text-[11px] tracking-[.08em] text-mute uppercase group-has-checked:text-paper/70">
      {weekday}
    </span>
    <span className={`mt-[3px] block font-serif text-2xl leading-[1.1] ${crossedOut}`}>{date}</span>
  </span>
);
const TimeChip = ({ time }: { time: string }) => (
  <span
    className={`${chip} py-2.5 text-center text-[13.5px] group-has-disabled:bg-paper2 ${crossedOut}`}
  >
    {time}
  </span>
);

/** Empty chips in the place of the days and times that are on their way. */
function Waiting() {
  return (
    <div aria-hidden="true" className="clear-both animate-pulse motion-reduce:animate-none">
      <div className={DAYS}>
        {Array.from({ length: 14 }, (_, n) => (
          <DayChip key={n} weekday={"\u00a0"} date={"\u00a0"} />
        ))}
      </div>
      <div className={TIMES}>
        {Array.from({ length: 5 }, (_, n) => (
          <TimeChip key={n} time={"\u00a0"} />
        ))}
      </div>
    </div>
  );
}

interface Props {
  /** Null while they are asked for, "failed" when they didn't come. */
  days: BookingDay[] | "failed" | null;
  picked: Slot | null;
  /** What is said about the days, under the question. */
  note: ReactNode;
  onPick: (slot: Slot) => void;
}

export function DayPicker({ days, picked, note, onPick }: Props) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const egyptTime = useId();
  const nameOf = (name: string, full: boolean) => (full ? t("fullName", { name }) : name);
  const offered = Array.isArray(days) && picked !== null ? { days, picked } : null;
  // The day picked is one of them, or none is picked any more: then the first one's times show.
  const shown = offered?.days.find(({ day }) => day === offered.picked.day) ?? offered?.days[0];
  const someFull = offered?.days.some(isFull) || shown?.times.some(({ full }) => full);
  return (
    <>
      <fieldset>
        <legend className={question}>{t("day")}</legend>
        {note}
        {days === null && <Waiting />}
        {offered !== null && shown !== undefined && (
          <Answers
            group="day"
            value={isFull(shown) ? null : offered.picked.day}
            onChange={(day) => {
              // The time stays, unless it is full on this day.
              onPick({ day, time: openAt(offered.days, day, offered.picked.time) });
            }}
            className={DAYS}
            choices={offered.days.map((one) => ({
              value: one.day,
              name: nameOf(
                `${formatWeekday(one.day, locale, "long")} ${formatDay(one.day, locale)}`,
                isFull(one),
              ),
              disabled: isFull(one),
              label: (
                <DayChip
                  weekday={formatWeekday(one.day, locale, "short")}
                  date={String(Number(one.day.slice(8)))}
                />
              ),
            }))}
          />
        )}
      </fieldset>
      {offered !== null && shown !== undefined && (
        <Choices
          legend={t("time")}
          hideLegend
          describedBy={egyptTime}
          group="time"
          value={offered.picked.time}
          onChange={(time) => {
            onPick({ day: shown.day, time });
          }}
          className={TIMES}
          choices={shown.times.map(({ time, full }) => ({
            value: time,
            name: nameOf(formatTime(time, locale), full),
            disabled: full,
            label: <TimeChip time={formatTime(time, locale)} />,
          }))}
        />
      )}
      {days !== "failed" && (
        <p className="mt-2.5 flex flex-wrap gap-x-5 text-[13px] text-mute">
          <span id={egyptTime}>{t("egyptTime")}</span>
          {someFull && <span>{t("fullNote")}</span>}
        </p>
      )}
    </>
  );
}
