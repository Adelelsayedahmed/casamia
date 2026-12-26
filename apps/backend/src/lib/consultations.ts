// Consultations (feature 005, contracts/store-api.md and contracts/admin-api.md "Consultations",
// FR-022 to FR-027): the times the site offers, a booking from it, and what the team does with one.
// The team's changes run one at a time, so no two of them ever share the last place at a time
// (SC-005), and one booking is never confirmed twice.
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { consultationWhatsapp } from "../emails/consultation";
import { loadTexts } from "../emails/format";
import {
  type Place,
  type Plan,
  type Status,
  type Time,
  TIMES,
} from "../modules/consultation/values";
import {
  addConsultationWorkflow,
  bookConsultationWorkflow,
  type ConsultationChange,
  changeConsultationWorkflow,
  consultationService,
  type NewConsultation,
  type Told,
} from "../workflows/consultation";
import type { Refusal } from "./bag-answers";
import {
  atOnceOf,
  type Confirmed,
  countConfirmed,
  daysFrom,
  isLate,
  leftAt,
  offeredDays,
  placesLeft,
  type Slot,
  timesOffered,
} from "./consultation-times";
import { egyptDay } from "./egypt-days";
import { readStore } from "./orders-email";

export interface ConsultationRecord extends Omit<NewConsultation, "time"> {
  id: string;
  time: string;
  created_at: Date;
  updated_at: Date;
}

/** What a visitor gives; the day and time are checked against those offered. */
export type Details = Omit<
  NewConsultation,
  "time" | "source" | "status" | "where" | "team_note"
> & { time: string };

/** How long one change waits for another, in seconds. */
const WAIT = 30;
const underLock = <T>(container: MedusaContainer, change: () => Promise<T>): Promise<T> =>
  container.resolve(Modules.LOCKING).execute("casamia-consultations", change, { timeout: WAIT });

/** How many can be held at once, and how many are confirmed at each time of these days. */
async function placesOn(
  container: MedusaContainer,
  days: string[],
): Promise<{ atOnce: number; confirmed: Confirmed }> {
  const bookings = await consultationService(container).listConsultations(
    { status: "confirmed", day: days },
    { select: ["id", "day", "time"], take: null },
  );
  return {
    atOnce: atOnceOf((await readStore(container)).metadata),
    confirmed: countConfirmed(bookings),
  };
}

/** The days and times the site offers. */
export async function siteTimes(container: MedusaContainer) {
  const days = offeredDays();
  const { atOnce, confirmed } = await placesOn(container, days);
  return timesOffered(days, confirmed, atOnce);
}

/** A booking from the site: kept as waiting, or refused with the times as they are now. */
export async function book(
  container: MedusaContainer,
  details: Details,
): Promise<{ id: string } | { refused: Refusal; days?: Awaited<ReturnType<typeof siteTimes>> }> {
  const days = await siteTimes(container);
  const offered = days
    .find(({ day }) => day === details.day)
    ?.times.find(({ time }) => time === details.time);
  if (offered === undefined) return { refused: "not_offered" };
  if (offered.full) return { refused: "time_full", days };
  const { result: id } = await bookConsultationWorkflow(container).run({
    input: {
      ...details,
      time: offered.time,
      source: "site",
      status: "waiting",
      where: null,
      team_note: null,
    },
  });
  return { id };
}

/** Another one after each change; a change names the one it was made on. */
const versionOf = ({ updated_at }: ConsultationRecord) => updated_at.toISOString();

/** One as the back office shows it; the ready WhatsApp message once it is confirmed. */
function viewOf(booking: ConsultationRecord) {
  const { id, place, plan, day, time, name, mobile, email, note, locale, source, status } = booking;
  return {
    id,
    version: versionOf(booking),
    place,
    plan,
    day,
    time,
    name,
    mobile,
    email,
    note,
    locale,
    source,
    status,
    where: booking.where,
    teamNote: booking.team_note,
    sentAt: booking.created_at,
    late: isLate(booking),
    whatsapp:
      status === "confirmed"
        ? `https://wa.me/${mobile.slice(1)}?text=${encodeURIComponent(consultationWhatsapp(booking))}`
        : null,
  };
}
export type ConsultationView = ReturnType<typeof viewOf>;

const slotOf = ({ day, time }: Slot) => `${day} ${time}`;
const ORDER: Status[] = ["waiting", "confirmed", "done", "cancelled"];

/**
 * The list's order: waiting first, the one that waits longest at the top; then the confirmed, the
 * soonest first; then the finished, the latest first.
 */
function inOrder(a: ConsultationRecord, b: ConsultationRecord): number {
  const groups = ORDER.indexOf(a.status) - ORDER.indexOf(b.status);
  if (groups !== 0) return groups;
  if (a.status === "waiting") return a.created_at.getTime() - b.created_at.getTime();
  const soonest = slotOf(a).localeCompare(slotOf(b));
  return a.status === "confirmed" ? soonest : -soonest;
}

const DAY_MS = 24 * 3_600_000;

/** The page's list or calendar, with the places left at each time from `from` to `to`. */
export async function consultationList(
  container: MedusaContainer,
  { from, to, status }: { from?: string; to?: string; status?: Status[] },
) {
  await loadTexts();
  const day = {
    ...(from === undefined ? {} : { $gte: from }),
    ...(to === undefined ? {} : { $lte: to }),
  };
  const bookings = (await consultationService(container).listConsultations(
    {
      ...(Object.keys(day).length === 0 ? {} : { day }),
      ...(status === undefined ? {} : { status }),
    },
    { take: null },
  )) as ConsultationRecord[];
  const days =
    from === undefined || to === undefined
      ? []
      : daysFrom(from, Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1);
  const { atOnce, confirmed } = await placesOn(container, days);
  return {
    consultations: bookings.sort(inOrder).map(viewOf),
    atOnce,
    left: placesLeft(days, confirmed, atOnce),
  };
}

/** What a change of the team's answers: the booking as it is now, or why it can't be. */
export type Answer =
  | { consultation: ConsultationView }
  | {
      refused: Refusal;
      /** For a full time: the times that have a place that day. */
      times?: Time[];
      /** For one that someone else changed meanwhile: the booking as it is now. */
      present?: ConsultationView;
    };

async function answer(container: MedusaContainer, id: string): Promise<Answer> {
  await loadTexts();
  const booking = await consultationService(container).retrieveConsultation(id);
  return { consultation: viewOf(booking) };
}

/** Why a booking can't be put at this time: its day is over, or the time is full. */
async function noPlaceAt(
  container: MedusaContainer,
  slot: Slot,
): Promise<Exclude<Answer, { consultation: ConsultationView }> | null> {
  if (slot.day < egyptDay(new Date())) return { refused: "past_consultation_day" };
  const { atOnce, confirmed } = await placesOn(container, [slot.day]);
  if (leftAt(slot, confirmed, atOnce) > 0) return null;
  return {
    refused: "time_full",
    times: TIMES.filter((time) => leftAt({ day: slot.day, time }, confirmed, atOnce) > 0),
  };
}

/** One the team adds by hand, for someone who called or wrote: on any day from today. */
export function addConsultation(
  container: MedusaContainer,
  { by, ...consultation }: Omit<NewConsultation, "source"> & { by: string },
): Promise<Answer> {
  return underLock(container, async () => {
    const refused = await noPlaceAt(container, consultation);
    if (refused !== null) return refused;
    const { result: id } = await addConsultationWorkflow(container).run({
      input: { consultation: { ...consultation, source: "team" }, by },
    });
    return answer(container, id);
  });
}

/** What the team typed or picked; what is left out stays. */
export type Fields = Partial<{
  place: Place;
  plan: Plan;
  day: string;
  time: Time;
  where: string | null;
  team_note: string | null;
}>;

interface Doing {
  id: string;
  /** The booking's version as this person saw it. */
  version: string;
  by: string;
}

/**
 * Runs a change on one booking under the lock, once it is found as this person saw it and may be
 * changed. One changed by someone else meanwhile stays as it is, so nobody's work is undone unseen.
 */
const changing = (
  container: MedusaContainer,
  { id, version }: Doing,
  may: (status: Status) => Refusal | null,
  change: (booking: ConsultationRecord) => Promise<Answer>,
): Promise<Answer> =>
  underLock(container, async () => {
    const [booking] = (await consultationService(container).listConsultations({
      id,
    })) as ConsultationRecord[];
    if (booking === undefined) return { refused: "no_consultation" };
    if (versionOf(booking) !== version) {
      await loadTexts();
      return { refused: "changed_meanwhile", present: viewOf(booking) };
    }
    const refused = may(booking.status);
    return refused === null ? change(booking) : { refused };
  });

const stateOf = ({ place, plan, day, time, status, where, team_note }: ConsultationRecord) =>
  ({ place, plan, day, time, status, where, team_note }) as ConsultationChange;
const isOpen = (status: Status) => status === "waiting" || status === "confirmed";

/** What a confirmed booking's visitor was told: another of these, and they are told again. */
const toldOf = ({ place, day, time, where }: ConsultationChange) =>
  JSON.stringify([place, day, time, where]);

/**
 * Changes one that is waiting or confirmed, or, with `confirm`, one that is waiting before it is
 * confirmed. A confirmed one stays so at its new time.
 */
export function changeConsultation(
  container: MedusaContainer,
  { fields, confirm, ...doing }: Doing & { fields: Fields; confirm: boolean },
): Promise<Answer> {
  const { id, by } = doing;
  const may = (status: Status): Refusal | null =>
    confirm
      ? status === "waiting"
        ? null
        : "not_waiting"
      : isOpen(status)
        ? null
        : "closed_consultation";
  return changing(container, doing, may, async (booking) => {
    const before = stateOf(booking);
    const after = { ...before, ...fields, ...(confirm ? { status: "confirmed" as const } : {}) };
    const moved = slotOf(before) !== slotOf(after);
    if (moved || confirm) {
      const refused = await noPlaceAt(container, after);
      if (refused !== null) return refused;
    }
    if (JSON.stringify(before) === JSON.stringify(after)) return answer(container, id);
    const told: Told | null = confirm
      ? "confirmed"
      : before.status === "confirmed" && toldOf(before) !== toldOf(after)
        ? "moved"
        : null;
    await changeConsultationWorkflow(container).run({
      input: {
        id,
        before,
        after,
        change: {
          action: told ?? "changed",
          ...(moved ? { from: slotOf(before) } : {}),
          ...(moved || confirm ? { to: slotOf(after) } : {}),
          by,
        },
        tell: stillAhead(after) ? told : null,
      },
    });
    return answer(container, id);
  });
}

/** Whether its day is not over: nobody is told about a day that is. */
const stillAhead = ({ day }: Slot) => day >= egyptDay(new Date());

/** Cancels one that is waiting or confirmed, or marks a confirmed one as done. */
export function endConsultation(
  container: MedusaContainer,
  { as, ...doing }: Doing & { as: "cancelled" | "done" },
): Promise<Answer> {
  const { id, by } = doing;
  const may = (status: Status): Refusal | null =>
    as === "done"
      ? status === "confirmed"
        ? null
        : "not_confirmed"
      : isOpen(status)
        ? null
        : "closed_consultation";
  return changing(container, doing, may, async (booking) => {
    const before = stateOf(booking);
    await changeConsultationWorkflow(container).run({
      input: {
        id,
        before,
        after: { ...before, status: as },
        change: { action: as, from: before.status, by },
        tell: as === "cancelled" && stillAhead(before) ? "cancelled" : null,
      },
    });
    return answer(container, id);
  });
}
