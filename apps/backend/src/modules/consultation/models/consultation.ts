import { model } from "@medusajs/framework/utils";
import { MOST, PLACES, PLANS, STATUSES, TIMES } from "../values";

/**
 * A free consultation (feature 005, data-model.md D40, one proposal, approved 26 Dec 2026): asked
 * for on the site or added by the team, and not linked to a customer's account, as a booking is made
 * without one. `created_at` is when it was sent. A waiting one takes no place at its time; how many
 * can be confirmed at once is `Store.metadata.consultations_at_once` (src/lib/consultation-times.ts).
 */
export const Consultation = model
  .define("consultation", {
    id: model.id({ prefix: "cons" }).primaryKey(),
    place: model.enum([...PLACES]),
    plan: model.enum([...PLANS]),
    /** The day in Egypt, YYYY-MM-DD. */
    day: model.text(),
    /** One of TIMES; text, as an enum's values can't hold a ":" in Medusa's own schema. */
    time: model.text(),
    name: model.text(),
    /** With its country code: "+201012345678". */
    mobile: model.text(),
    email: model.text().nullable(),
    /** As the visitor wrote it. */
    note: model.text().nullable(),
    /** The language it was booked in: their emails and WhatsApp message are in it. */
    locale: model.enum(["en", "ar"]),
    source: model.enum(["site", "team"]),
    status: model.enum([...STATUSES]).default("waiting"),
    /** The address or the video link, typed by the team; the visitor gets it. */
    where: model.text().nullable(),
    /** For the team only. */
    team_note: model.text().nullable(),
  })
  .indexes([{ name: "IDX_consultation_day_status", on: ["day", "status"] }])
  .checks([
    {
      name: "consultation_day_format",
      expression: (c) => `${c.day} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`,
    },
    {
      name: "consultation_time_known",
      expression: (c) => `${c.time} IN (${TIMES.map((time) => `'${time}'`).join(", ")})`,
    },
    {
      name: "consultation_name_length",
      expression: (c) => `char_length(${c.name}) BETWEEN 1 AND ${String(MOST.name)}`,
    },
    {
      name: "consultation_note_length",
      expression: (c) => `char_length(${c.note}) <= ${String(MOST.note)}`,
    },
    {
      name: "consultation_where_length",
      // "where" is a word of SQL's own, so its name is quoted.
      expression: `char_length("where") <= ${String(MOST.where)}`,
    },
    {
      name: "consultation_team_note_length",
      expression: (c) => `char_length(${c.team_note}) <= ${String(MOST.team_note)}`,
    },
  ]);
