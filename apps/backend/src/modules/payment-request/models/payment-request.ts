import { model } from "@medusajs/framework/utils";

/**
 * The team asking for a payment on an order (feature 004, data-model.md D31, option A), linked to
 * the order (src/links/payment-request-order.ts) and to a payment collection of its own for its
 * amount (src/links/payment-request-payment-collection.ts). `created_at` is when it was asked. An
 * order may have several over time, at most one waiting (the routes check it under the order's
 * lock). The link's key itself is kept nowhere: only its SHA-256.
 */
export const PaymentRequest = model
  .define("payment_request", {
    id: model.id({ prefix: "preq" }).primaryKey(),
    /** Whole pounds, from 1 up to what was still to pay. */
    amount: model.number(),
    key_hash: model.text().unique(),
    /** The link works before this moment. */
    expires_at: model.dateTime(),
    /** `paid` online or by hand; `ended` with its link or its order; `replaced` by a new one. */
    status: model.enum(["waiting", "paid", "ended", "replaced"]).default("waiting"),
    /** The team member who asked (their user id). */
    created_by: model.text(),
  })
  .checks([{ name: "payment_request_amount", expression: (c) => `${c.amount} >= 1` }]);
