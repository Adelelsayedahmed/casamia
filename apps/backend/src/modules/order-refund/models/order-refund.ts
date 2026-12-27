import { model } from "@medusajs/framework/utils";

/**
 * A refund the team makes on an order (feature 004, data-model.md D32, option A), linked to the
 * order (src/links/order-refund-order.ts). `created_at` is when it was made. Once its money is on
 * its way (`sent`), a Medusa refund marked `metadata.order_refund_id` stands for it on the payment
 * it came from (D35), so Medusa's own order page counts it.
 */
export const OrderRefund = model
  .define("order_refund", {
    id: model.id({ prefix: "oref" }).primaryKey(),
    /** Whole pounds, from 1. */
    amount: model.number(),
    way: model.enum(["paymob", "bank_transfer"]),
    /**
     * Money given back lowers what the order costs; the others return what was paid too much: a
     * return settled lowered the costs itself (feature 005, D42).
     */
    reason: model.enum(["cancelled", "overpaid", "given_back", "returned"]),
    /**
     * `to_send`: a bank transfer the team has still to make. `pending`: Paymob has not said yet.
     * `failed`: Paymob refused it, and it can be tried again.
     */
    status: model.enum(["to_send", "pending", "sent", "failed"]),
    /** Paymob's reason; empty unless `failed`. */
    failure: model.text().nullable(),
    sent_at: model.dateTime().nullable(),
    /** The Paymob payment it goes back on (Medusa's payment id); empty for a bank transfer. */
    payment_id: model.text().nullable(),
    /** Paymob's own number for it, once Paymob gave one: its notices are matched by it. */
    paymob_refund_id: model.text().nullable(),
    /** The team member who made it (their user id); `paymob` for one made at Paymob by nobody here. */
    created_by: model.text(),
    /** The team member who recorded a bank transfer as sent. */
    sent_by: model.text().nullable(),
    /** The return it pays back; empty for any other refund. */
    return_id: model.text().nullable(),
  })
  .checks([{ name: "order_refund_amount", expression: (c) => `${c.amount} >= 1` }]);
