// The Consultations page's calendar (feature 005, FR-024, FR-026): a week with its five times, each
// with its bookings and the places left, or a month whose days open their week. On a phone the week's
// days stand under each other. Cancelled ones are not in it: they hold no place.
import { Button, clx, Heading, Text } from "@medusajs/ui";
import { TIMES } from "../../modules/consultation/values";
import {
  addDays,
  addMonths,
  type Answer,
  type Consultation,
  hour,
  listPath,
  longDay,
  monthName,
  monthOf,
  PLACE,
  shortDay,
  standing,
  useAnswer,
  WEEKDAYS,
  weekOf,
} from "./consultations";

export type View = "week" | "month";

const COLOR = {
  orange: "border-ui-tag-orange-border bg-ui-tag-orange-bg text-ui-tag-orange-text",
  red: "border-ui-tag-red-border bg-ui-tag-red-bg text-ui-tag-red-text",
  green: "border-ui-tag-green-border bg-ui-tag-green-bg text-ui-tag-green-text",
  grey: "border-ui-tag-neutral-border bg-ui-tag-neutral-bg text-ui-tag-neutral-text",
};

/** The places left, in words. */
const leftText = (left: number) => (left === 0 ? "Full" : `${String(left)} left`);
const sum = (numbers: number[]) => numbers.reduce((total, one) => total + one, 0);

interface Shown {
  days: string[];
  answer: Answer;
  today: string;
}

function Week({ days, answer, today, onOpen }: Shown & { onOpen: (one: Consultation) => void }) {
  return (
    <ol className="grid lg:grid-cols-7 lg:grid-rows-[auto_repeat(5,minmax(88px,auto))] lg:divide-x">
      {days.map((day) => (
        <li key={day} className="border-t lg:row-span-6 lg:grid lg:grid-rows-subgrid">
          <Heading level="h3" className="bg-ui-bg-subtle px-3 py-2">
            {`${shortDay(day)}${day === today ? " · today" : ""}`}
          </Heading>
          {TIMES.map((time) => {
            const booked = answer.consultations.filter(
              (one) => one.day === day && one.time === time,
            );
            const left = answer.left.find((one) => one.day === day && one.time === time)?.left;
            return (
              <div key={time} className="flex flex-col gap-y-1 border-t px-3 py-2">
                <Text size="xsmall" className="text-ui-fg-subtle flex justify-between gap-x-2">
                  <span>{hour(time)}</span>
                  {left !== undefined && day >= today && (
                    <span className={clx(left === 0 && "text-ui-fg-base font-medium")}>
                      {leftText(left)}
                    </span>
                  )}
                </Text>
                {booked.map((one) => {
                  const [color, words] = standing(one, today);
                  return (
                    <button
                      key={one.id}
                      type="button"
                      onClick={() => {
                        onOpen(one);
                      }}
                      className={clx(
                        "txt-compact-xsmall w-full rounded border px-2 py-1 text-start",
                        "focus-visible:shadow-borders-focus outline-none",
                        COLOR[color],
                      )}
                    >
                      <span className="block truncate font-medium">
                        <bdi>{one.name}</bdi>
                      </span>
                      <span className="block">{PLACE[one.place]}</span>
                      <span className="block">{words}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </li>
      ))}
    </ol>
  );
}

/** How many names a day of the month shows. */
const NAMES = 2;

function Month({
  days,
  answer,
  today,
  month,
  onDay,
}: Shown & { month: string; onDay: (day: string) => void }) {
  return (
    <div className="border-t">
      <div aria-hidden="true" className="bg-ui-bg-subtle grid grid-cols-7 divide-x">
        {WEEKDAYS.map((name) => (
          <Text key={name} size="xsmall" weight="plus" className="px-1 py-2 text-center lg:px-3">
            {name}
          </Text>
        ))}
      </div>
      <ol className="grid grid-cols-7">
        {days.map((day) => {
          const booked = answer.consultations
            .filter((one) => one.day === day)
            .sort((a, b) => a.time.localeCompare(b.time));
          const left = sum(answer.left.filter((one) => one.day === day).map((one) => one.left));
          const ahead = day >= today;
          const count = `${String(booked.length)} ${booked.length === 1 ? "consultation" : "consultations"}`;
          return (
            <li key={day} className="border-e border-t [&:nth-child(7n)]:border-e-0">
              <button
                type="button"
                onClick={() => {
                  onDay(day);
                }}
                className={clx(
                  "txt-compact-xsmall hover:bg-ui-bg-base-hover flex h-full min-h-20 w-full flex-col gap-y-1 p-1 text-start lg:min-h-28 lg:p-2",
                  "focus-visible:shadow-borders-focus outline-none",
                  day.slice(0, 7) !== month.slice(0, 7) && "bg-ui-bg-subtle",
                )}
              >
                <span className="sr-only">
                  {[longDay(day), count, ...(ahead ? [leftText(left)] : [])].join(", ")}
                </span>
                <span
                  aria-hidden="true"
                  className="flex w-full flex-1 flex-col items-start gap-y-1"
                >
                  <span
                    className={clx(
                      "txt-compact-small rounded px-1",
                      day === today && "bg-ui-contrast-bg-base text-ui-contrast-fg-primary",
                    )}
                  >
                    {Number(day.slice(8))}
                  </span>
                  {booked.length > 0 && (
                    <span className="rounded border px-1 text-center lg:hidden">
                      {booked.length}
                    </span>
                  )}
                  {booked.slice(0, NAMES).map((one) => (
                    <span
                      key={one.id}
                      className={clx(
                        "hidden w-full truncate rounded border px-1 lg:block",
                        COLOR[standing(one, today)[0]],
                      )}
                    >
                      {`${hour(one.time)} `}
                      <bdi>{one.name}</bdi>
                    </span>
                  ))}
                  {booked.length > NAMES && (
                    <span className="hidden lg:block">{`+${String(booked.length - NAMES)} more`}</span>
                  )}
                  {ahead && (
                    <span
                      className={clx("mt-auto", left === 0 ? "font-medium" : "text-ui-fg-subtle")}
                    >
                      {leftText(left)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

interface Props {
  view: View;
  /** The day whose week or month is shown. */
  day: string;
  today: string;
  /** Another one asks for the bookings again. */
  turn: number;
  onDay: (day: string, view: View) => void;
  onOpen: (consultation: Consultation) => void;
}

export function ConsultationCalendar({ view, day, today, turn, onDay, onOpen }: Props) {
  const days = view === "week" ? weekOf(day) : monthOf(day);
  const [from, to] = [days[0] as string, days.at(-1) as string];
  const answer = useAnswer(listPath(["waiting", "confirmed", "done"], from, to), turn);
  const go = (count: number) => {
    onDay(view === "week" ? addDays(day, 7 * count) : addMonths(day, count), view);
  };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <Heading level="h2" aria-live="polite">
          {view === "week"
            ? `${shortDay(from)} – ${shortDay(to)} ${to.slice(0, 4)}`
            : monthName(day)}
        </Heading>
        <div className="flex gap-x-2">
          <Button
            size="small"
            variant="secondary"
            aria-label={`The ${view} before`}
            onClick={() => {
              go(-1);
            }}
          >
            ‹
          </Button>
          <Button
            size="small"
            variant="secondary"
            onClick={() => {
              onDay(today, view);
            }}
          >
            Today
          </Button>
          <Button
            size="small"
            variant="secondary"
            aria-label={`The next ${view}`}
            onClick={() => {
              go(1);
            }}
          >
            ›
          </Button>
        </div>
      </div>
      {answer === null || answer === "failed" ? (
        <Text size="small" className="text-ui-fg-subtle border-t px-6 py-4">
          {answer === null
            ? "Loading the calendar…"
            : "The calendar could not be loaded. Reload the page to try again."}
        </Text>
      ) : view === "week" ? (
        <Week days={days} answer={answer} today={today} onOpen={onOpen} />
      ) : (
        <Month
          days={days}
          answer={answer}
          today={today}
          month={day}
          onDay={(picked) => {
            onDay(picked, "week");
          }}
        />
      )}
    </>
  );
}
