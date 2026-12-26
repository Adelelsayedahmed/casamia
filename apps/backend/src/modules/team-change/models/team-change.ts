import { model } from "@medusajs/framework/utils";

/** What a line of the history is about (data-model.md D38). */
export const CHANGED = ["order", "consultation", "return", "content", "staff", "settings"] as const;

/**
 * One thing a person did in the back office (feature 005, data-model.md D38, option A): an order's
 * timeline and "last changed by" come from here (FR-002, FR-021). Payments and refunds keep who
 * made them already (004 D30, D32). No customer's details are kept in it.
 */
export const TeamChange = model
  .define("team_change", {
    id: model.id({ prefix: "tchg" }).primaryKey(),
    what: model.enum([...CHANGED]),
    /** The id of that order, booking, return, part of the page or person. */
    about: model.text(),
    /** Such as `stage`, `delivery_day`, `confirmed`, `saved`. */
    action: model.text(),
    /** Short words such as `placed` → `in_production`; empty when there is none. */
    from: model.text().nullable(),
    to: model.text().nullable(),
    /** The person's user id; empty for the shop itself. */
    by: model.text().nullable(),
  })
  .indexes([{ name: "IDX_team_change_what_about", on: ["what", "about"] }]);
