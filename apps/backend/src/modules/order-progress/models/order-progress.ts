import { model } from "@medusajs/framework/utils";
import { CARRIERS, MOST } from "../../../lib/delivery-plan";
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
    /** The day it is delivered (YYYY-MM-DD, in Egypt); what follows needs it. */
    delivery_day: model.text().nullable(),
    /** The hours of that day, HH:MM, both or neither. */
    delivery_from: model.text().nullable(),
    delivery_to: model.text().nullable(),
    carrier: model.enum([...CARRIERS]).nullable(),
    /** For the driver; the customer never sees it. */
    delivery_note: model.text().nullable(),
    /** Of a courier only; the customer sees them. */
    courier_name: model.text().nullable(),
    courier_link: model.text().nullable(),
  })
  .indexes([{ name: "IDX_order_progress_open_due_day", on: ["open", "due_day"] }])
  .checks([
    {
      name: "order_progress_delivery_day_format",
      expression: (c) => `${c.delivery_day} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`,
    },
    {
      name: "order_progress_delivery_hours",
      // Both or neither, one after the other. "HH:MM" sorts as the clock does. A check that comes to
      // NULL passes, so what may be empty is asked for first.
      expression: (c) =>
        `(${c.delivery_from} IS NULL) = (${c.delivery_to} IS NULL) AND (${c.delivery_from} IS NULL OR ${c.delivery_from} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND ${c.delivery_to} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND ${c.delivery_from} < ${c.delivery_to})`,
    },
    {
      name: "order_progress_delivery_needs_day",
      expression: (c) =>
        `${c.delivery_day} IS NOT NULL OR (${c.delivery_from} IS NULL AND ${c.carrier} IS NULL AND ${c.delivery_note} IS NULL AND ${c.courier_name} IS NULL AND ${c.courier_link} IS NULL)`,
    },
    {
      name: "order_progress_courier",
      expression: (c) =>
        `${c.carrier} IS NOT DISTINCT FROM 'courier' OR (${c.courier_name} IS NULL AND ${c.courier_link} IS NULL)`,
    },
    {
      name: "order_progress_delivery_note_length",
      expression: (c) => `char_length(${c.delivery_note}) <= ${String(MOST.note)}`,
    },
    {
      name: "order_progress_courier_name_length",
      expression: (c) => `char_length(${c.courier_name}) <= ${String(MOST.courierName)}`,
    },
    {
      name: "order_progress_courier_link",
      expression: (c) =>
        `${c.courier_link} LIKE 'https://%' AND char_length(${c.courier_link}) <= ${String(MOST.courierLink)}`,
    },
  ]);
