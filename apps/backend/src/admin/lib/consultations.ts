// What the Consultations page's parts share (feature 005 phase 4, contracts/admin-api.md
// "Consultations"): its calls, its words, and the days of its calendar, whose weeks start on
// Saturday as in Egypt. Days are texts, "2027-01-10", and read the same in any time zone.
import { useEffect, useState } from "react";
import { daysFrom } from "../../lib/consultation-times";
import type { ConsultationView } from "../../lib/consultations";
import type { Place, Plan, Status, Time } from "../../modules/consultation/values";
import { call } from "./request";

export const CONSULTATIONS_PATH = "/admin/consultations";

/** One as the backend answers it. */
export type Consultation = Omit<ConsultationView, "sentAt"> & { sentAt: string };
export interface Answer {
  consultations: Consultation[];
  /** How many can be held at the same time. */
  atOnce: number;
  /** The places left at each time of the days asked for. */
  left: { day: string; time: Time; left: number }[];
}

export const PLACE: Record<Place, string> = {
  showroom: "At the showroom",
  home: "In their home",
  video: "Video call",
};
export const PLAN: Record<Plan, string> = {
  piece: "One piece",
  room: "A room",
  home: "A whole home",
};

type Color = "orange" | "red" | "green" | "grey";

/** Where one stands, in a word or two and its colour. */
export function standing(
  { status, late, day }: Pick<Consultation, "status" | "late" | "day">,
  today: string,
): [Color, string] {
  if (status === "waiting") return late ? ["red", "Waiting over a day"] : ["orange", "Waiting"];
  if (status === "confirmed")
    return day < today ? ["orange", "Was it held?"] : ["green", "Confirmed"];
  return ["grey", status === "done" ? "Done" : "Cancelled"];
}

/** "3 pm", of "15:00"; none of the times is at noon. */
export function hour(time: string): string {
  const at = Number(time.slice(0, 2));
  return at < 12 ? `${String(at)} am` : `${String(at - 12)} pm`;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
  return (day: string) => formatter.format(new Date(day));
};
const weekday = format({ weekday: "long" });
const shortWeekday = format({ weekday: "short" });
const dayMonth = format({ day: "numeric", month: "long" });
const shortDayMonth = format({ day: "numeric", month: "short" });

/** "Saturday 12 December". */
export const longDay = (day: string) => `${weekday(day)} ${dayMonth(day)}`;
/** "Sat 12 Dec". */
export const shortDay = (day: string) => `${shortWeekday(day)} ${shortDayMonth(day)}`;
/** "Sat 12 Dec, 3 pm". */
export const slotText = ({ day, time }: { day: string; time: string }) =>
  `${shortDay(day)}, ${hour(time)}`;
/** "December 2026". */
export const monthName = format({ month: "long", year: "numeric" });
export const WEEKDAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];

/** The day so many days later, or earlier for a number under 0. */
export const addDays = (day: string, count: number): string =>
  new Date(Date.parse(day) + count * 24 * 3_600_000).toISOString().slice(0, 10);

/** The first day of the month so many months later. */
export function addMonths(day: string, count: number): string {
  const first = new Date(`${day.slice(0, 7)}-01`);
  first.setUTCMonth(first.getUTCMonth() + count);
  return first.toISOString().slice(0, 10);
}

/** The Saturday a day's week starts on. */
const saturday = (day: string) => addDays(day, -((new Date(day).getUTCDay() + 1) % 7));

/** The seven days of a day's week, from Saturday. */
export const weekOf = (day: string) => daysFrom(saturday(day), 7);

/** The whole weeks that a day's month is in. */
export function monthOf(day: string): string[] {
  const from = saturday(addMonths(day, 0));
  const last = addDays(addMonths(day, 1), -1);
  const weeks = 1 + (Date.parse(saturday(last)) - Date.parse(from)) / (7 * 24 * 3_600_000);
  return daysFrom(from, weeks * 7);
}

/** The path of the list's or the calendar's part. */
export function listPath(statuses: Status[], from?: string, to?: string): string {
  const query = new URLSearchParams(statuses.map((status) => ["status[]", status]));
  if (from !== undefined) query.set("from", from);
  if (to !== undefined) query.set("to", to);
  return `${CONSULTATIONS_PATH}?${query.toString()}`;
}

/**
 * What the backend answers to a path, asked again with each new `turn`: null until it comes, or
 * "failed". The answer before stays while the same path is asked again, and when it can't be had again
 * for a moment. Nothing is asked for null.
 */
export function useAnswer(path: string | null, turn: number): Answer | "failed" | null {
  const [got, setGot] = useState<{ path: string; answer: Answer | "failed" } | null>(null);
  useEffect(() => {
    if (path === null) return;
    let wanted = true;
    const keep = (answer: Answer | "failed") => {
      if (!wanted) return;
      setGot((had) => (answer === "failed" && had?.path === path ? had : { path, answer }));
    };
    call<Answer>(path).then(keep, () => {
      keep("failed");
    });
    return () => {
      wanted = false;
    };
  }, [path, turn]);
  return got !== null && got.path === path ? got.answer : null;
}
