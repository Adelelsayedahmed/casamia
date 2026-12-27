import { model } from "@medusajs/framework/utils";
import { BACK_BY, MOST, STATUSES } from "../values";

/**
 * A request to return pieces of a delivered order (feature 005, data-model.md D42, option A, approved
 * 26 Dec 2026), linked to it (src/links/return-request-order.ts). `created_at` is when it was asked
 * for. The money goes back with feature 004's refunds, whose `return_id` names this one.
 */
export const ReturnRequest = model
  .define("return_request", {
    id: model.id({ prefix: "rret" }).primaryKey(),
    status: model.enum([...STATUSES]).default("sent"),
    /** The pieces: a list of `ReturnItem` (values.ts). */
    items: model.json(),
    explanation: model.text().nullable(),
    back_by: model.enum([...BACK_BY]),
    /** Whole pounds, as on the day it was asked for: what the trip costs, and what they get back. */
    trip_fee: model.number(),
    offered: model.number(),
    /** How much of it is the first delivery's fee: given back once, with the whole order. */
    delivery: model.number(),
    asked_by: model.enum(["customer", "team"]),
    /** The team's reason, when it is declined. */
    answer: model.text().nullable(),
    /** When the pieces came back. */
    received_at: model.dateTime().nullable(),
    /** What the Owner settled: the order costs this much less. Empty until then. */
    amount: model.number().nullable(),
  })
  .checks([
    { name: "return_request_trip_fee", expression: (c) => `${c.trip_fee} >= 0` },
    { name: "return_request_offered", expression: (c) => `${c.offered} >= 0` },
    { name: "return_request_delivery", expression: (c) => `${c.delivery} >= 0` },
    { name: "return_request_amount", expression: (c) => `${c.amount} >= 0` },
    {
      name: "return_request_items",
      expression: (c) =>
        `jsonb_typeof(${c.items}) = 'array' AND jsonb_array_length(${c.items}) > 0`,
    },
    {
      name: "return_request_explanation_length",
      expression: (c) => `char_length(${c.explanation}) <= ${String(MOST)}`,
    },
    {
      name: "return_request_answer_length",
      expression: (c) => `char_length(${c.answer}) <= ${String(MOST)}`,
    },
    {
      // Settled is with an amount, and only settled is.
      name: "return_request_settled",
      expression: (c) => `(${c.status} = 'refunded') = (${c.amount} IS NOT NULL)`,
    },
  ]);
