// The "Consultations" page (feature 005, FR-024 to FR-026, contracts/admin-api.md "Consultations"; a
// pick taken while Adel was away, docs/decisions.md): the bookings from the site and those added by
// hand, as a list (waiting first, the longest wait at the top) and as a calendar by week or month
// with the places left at each time. Pressing one opens it at the side. The team's email about a new
// booking opens it here too (`?open=<id>`). It asks again each minute while it is looked at, so what
// came or changed meanwhile, and the day itself, are never old on a page left open.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, StatusBadge, Tabs, Text, toast } from "@medusajs/ui";
import { useEffect, useRef, useState } from "react";
import { egyptDay } from "../../../lib/egypt-days";
import { ConsultationCalendar, type View } from "../../lib/consultation-calendar";
import { ConsultationDrawer } from "../../lib/consultation-drawer";
import {
  addDays,
  type Answer,
  type Consultation,
  listPath,
  PLACE,
  PLAN,
  slotText,
  standing,
  useAnswer,
} from "../../lib/consultations";

const MINUTE = 60_000;
/** The finished ones the list can show: with a day in the last month, or later. */
const FINISHED_DAYS = 30;

interface RowsProps {
  title: string;
  list: Consultation[];
  /** What is said when there are none. */
  none: string;
  today: string;
  onOpen: (one: Consultation) => void;
}
const Rows = ({ title, list, none, today, onOpen }: RowsProps) => (
  <section aria-label={title} className="border-t">
    <Heading level="h2" className="px-6 pt-4 pb-2">
      {`${title} · ${String(list.length)}`}
    </Heading>
    {list.length === 0 ? (
      <Text size="small" className="text-ui-fg-subtle px-6 pb-4">
        {none}
      </Text>
    ) : (
      <ul className="divide-y">
        {list.map((one) => {
          const [color, words] = standing(one, today);
          return (
            <li key={one.id}>
              <button
                type="button"
                onClick={() => {
                  onOpen(one);
                }}
                className="txt-small hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus grid w-full gap-x-6 gap-y-1 px-6 py-3 text-start outline-none md:grid-cols-[150px_minmax(0,1fr)_minmax(0,1fr)_170px] md:items-center"
              >
                <span className="font-medium">{slotText(one)}</span>
                <span className="min-w-0">
                  <span className="block truncate">
                    <bdi>{one.name}</bdi>
                  </span>
                  <span className="text-ui-fg-subtle">{one.mobile}</span>
                </span>
                <span className="text-ui-fg-subtle">{`${PLACE[one.place]} · ${PLAN[one.plan]}`}</span>
                <span className="md:justify-self-end">
                  <StatusBadge color={color}>{words}</StatusBadge>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    )}
  </section>
);

const wait = (what: string, answer: "failed" | null) => (
  <Text size="small" className="text-ui-fg-subtle border-t px-6 py-4">
    {answer === null
      ? `Loading the ${what}…`
      : `The ${what} could not be loaded. Reload the page to try again.`}
  </Text>
);

const VIEWS = [
  ["list", "List"],
  ["week", "Week"],
  ["month", "Month"],
] as const;

/** What the panel at the side shows; null when it is closed. */
type Shown = Consultation | "new" | null;

const ConsultationsPage = () => {
  /** The bookings are asked for once more with each turn, and hold for the time they were asked at. */
  const [{ turn, at }, setAsked] = useState(() => ({ turn: 0, at: new Date() }));
  const askAgain = () => {
    setAsked((before) => ({ turn: before.turn + 1, at: new Date() }));
  };
  // The day it is in Egypt, whatever time zone the computer is set to.
  const today = egyptDay(at);
  const [view, setView] = useState<View | "list">("list");
  const [day, setDay] = useState(today);
  // Each opening has a panel of its own: one still sliding away would take the next press as its own
  // closing.
  const [{ shown, opening }, setPanel] = useState<{ shown: Shown; opening: number }>({
    shown: null,
    opening: 0,
  });
  const show = (next: Consultation | "new") => {
    setPanel((before) => ({ shown: next, opening: before.opening + 1 }));
  };
  const [finishedShown, setFinishedShown] = useState(false);
  const open = useAnswer(listPath(["waiting", "confirmed"]), turn);
  const finished = useAnswer(
    finishedShown ? listPath(["done", "cancelled"], addDays(today, -FINISHED_DAYS)) : null,
    turn,
  );

  useEffect(() => {
    const look = () => {
      if (document.visibilityState === "visible") askAgain();
    };
    const minutes = setInterval(look, MINUTE);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(minutes);
      document.removeEventListener("visibilitychange", look);
    };
  }, []);

  // The one the team's email leads to, once.
  const asked = useRef(new URLSearchParams(window.location.search).get("open"));
  useEffect(() => {
    if (asked.current === null || open === null || open === "failed") return;
    const found = open.consultations.find(({ id }) => id === asked.current);
    asked.current = null;
    if (found === undefined) toast.info("This consultation isn't in the list any more");
    else show(found);
  }, [open]);

  const of = (answer: Answer, status: Consultation["status"]) =>
    answer.consultations.filter((one) => one.status === status);
  const rows = { today, onOpen: show };

  return (
    <Container className="overflow-hidden p-0">
      <div className="flex items-start justify-between gap-x-4 px-6 py-4">
        <div>
          <Heading level="h1">Consultations</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            {open === null || open === "failed"
              ? "Booked on the site, or added by hand."
              : `A time closes on the site once ${String(open.atOnce)} ${open.atOnce === 1 ? "is" : "are"} confirmed for it. The Owner sets this number in Settings › Store.`}
          </Text>
        </div>
        <Button
          size="small"
          className="shrink-0"
          onClick={() => {
            show("new");
          }}
        >
          Add by hand
        </Button>
      </div>
      <Tabs
        value={view}
        onValueChange={(value) => {
          setView(value as View | "list");
        }}
      >
        <div className="px-6 pb-4">
          <Tabs.List>
            {VIEWS.map(([value, name]) => (
              <Tabs.Trigger key={value} value={value}>
                {name}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </div>
        <Tabs.Content value="list">
          {open === null || open === "failed" ? (
            wait("consultations", open)
          ) : (
            <>
              <Rows
                {...rows}
                title="Waiting for a call"
                list={of(open, "waiting")}
                none="Nobody is waiting."
              />
              <Rows
                {...rows}
                title="Confirmed"
                list={of(open, "confirmed")}
                none="None is confirmed."
              />
              {!finishedShown ? (
                <div className="border-t px-6 py-4">
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => {
                      setFinishedShown(true);
                    }}
                  >
                    Show done and cancelled
                  </Button>
                </div>
              ) : finished === null || finished === "failed" ? (
                wait("done and cancelled ones", finished)
              ) : (
                <Rows
                  {...rows}
                  title="Done and cancelled, the last 30 days"
                  list={finished.consultations}
                  none="None yet."
                />
              )}
            </>
          )}
        </Tabs.Content>
        {(["week", "month"] as const).map((one) => (
          <Tabs.Content key={one} value={one} className="border-t">
            <ConsultationCalendar
              view={one}
              day={day}
              today={today}
              turn={turn}
              onDay={(picked, next) => {
                setDay(picked);
                setView(next);
              }}
              onOpen={show}
            />
          </Tabs.Content>
        ))}
      </Tabs>
      <ConsultationDrawer
        key={opening}
        shown={shown}
        today={today}
        turn={turn}
        onClose={() => {
          setPanel((before) => ({ ...before, shown: null }));
        }}
        onTried={(now) => {
          // Unless it was closed meanwhile, or another one opened.
          if (now !== null) {
            setPanel((before) =>
              before.shown === null || before.opening !== opening
                ? before
                : { ...before, shown: now },
            );
          }
          askAgain();
        }}
      />
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Consultations",
  // The first of Casamia's pages in the menu (menu.unit.spec.ts): this one is each day's work.
  rank: 1,
  permissions: ["casamia_consultations:read"],
});

export default ConsultationsPage;
