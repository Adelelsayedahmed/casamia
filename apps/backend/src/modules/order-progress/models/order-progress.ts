import { model } from "@medusajs/framework/utils";
import { STAGES } from "../../../lib/order-stages";

/**
 * Where an order stands before it is delivered (feature 005, data-model.md D37, option A), one row for
 * each order, linked to it (src/links/order-progress-order.ts) and made while it is placed. Delivered
 * and cancelled are not here: they stay Medusa's own.
 */
export const OrderProgress = model
  .define("order_progress", {
    id: model.id({ prefix: "oprog" }).primaryKey(),
    stage: model.enum([...STAGES]).default("placed"),
    /** It was in production once; never false again, as what a cancelled order may keep follows it. */
    production_started: model.boolean().default(false),
    has_made_to_order: model.boolean(),
    /** The day in Egypt (YYYY-MM-DD) it was placed plus its longest lead time; empty from stock. */
    due_day: model.text().nullable(),
    /** False once it is delivered or cancelled. */
    open: model.boolean().default(true),
  })
  .indexes([{ name: "IDX_order_progress_open_due_day", on: ["open", "due_day"] }]);
