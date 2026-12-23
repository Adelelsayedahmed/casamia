import { model } from "@medusajs/framework/utils";

/**
 * A customer's request to cancel an order (data-model.md D20, option A), linked to the order
 * (src/links/cancel-request-order.ts). It waits until the team accepts it, which cancels the order
 * with Medusa's own cancel, or declines it; `created_at` is the day it was asked. An order may have
 * several over time, at most one waiting (the routes check it under the order's lock). The
 * database itself keeps the reason to 1,000 characters.
 */
export const CancelRequest = model
  .define("cancel_request", {
    id: model.id({ prefix: "creq" }).primaryKey(),
    /** As the customer wrote it, trimmed; empty when none was given. */
    reason: model.text().nullable(),
    status: model.enum(["waiting", "accepted", "declined"]).default("waiting"),
    /** When the team answered; empty while it waits. */
    answered_at: model.dateTime().nullable(),
  })
  .checks([
    {
      name: "cancel_request_reason_length",
      expression: (c) => `${c.reason} IS NULL OR char_length(${c.reason}) <= 1000`,
    },
  ]);
