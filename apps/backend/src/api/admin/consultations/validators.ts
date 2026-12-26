import { z } from "@medusajs/framework/zod";
import { isDay } from "../../../lib/egypt-days";
import { MOST, PLACES, PLANS, STATUSES, TIMES } from "../../../modules/consultation/values";
import { CONTROL_IN_NOTE, mayBeEmpty } from "../../../lib/typed-text";
import { DRAWER } from "../../store/consultations/validators";

const day = z.string().refine(isDay);
const DAY_MS = 24 * 3_600_000;

/** The list's or the calendar's part: its days, two months at most, and one status or more. */
export const ListConsultations = z
  .object({
    from: day.optional(),
    to: day.optional(),
    status: z
      .union([z.enum(STATUSES).transform((status) => [status]), z.array(z.enum(STATUSES))])
      .optional(),
  })
  .strict()
  .refine(
    ({ from, to }) =>
      from === undefined ||
      to === undefined ||
      (from <= to && Date.parse(to) - Date.parse(from) <= 62 * DAY_MS),
  );

/** One added by hand: the drawer's fields, where it stands, and what the team adds. */
export const AddConsultation = z
  .object({
    ...DRAWER,
    day,
    status: z.enum(["waiting", "confirmed"]),
    where: mayBeEmpty(MOST.where),
    teamNote: mayBeEmpty(MOST.team_note, CONTROL_IN_NOTE),
  })
  .strict();

/** The version a change is made on, as the person who makes it read it. */
const VERSION = { version: z.string() };

/** What the team changes; what is left out stays, and an empty text is taken away. */
export const ChangeConsultation = z
  .object({
    place: z.enum(PLACES),
    plan: z.enum(PLANS),
    day,
    time: z.enum(TIMES),
    where: mayBeEmpty(MOST.where),
    teamNote: mayBeEmpty(MOST.team_note, CONTROL_IN_NOTE),
  })
  .partial()
  .extend(VERSION)
  .strict();

/** Cancelling one, or marking it as done. */
export const EndConsultation = z.object(VERSION).strict();
