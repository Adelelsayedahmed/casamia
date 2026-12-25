import { model } from "@medusajs/framework/utils";

/**
 * How a piece reaches the customer (data-model.md D7): "parcel" by courier, "team" delivered and
 * installed by Casamia's team. Not "furniture", which is a category's handle (Adel, 16 Dec 2026).
 */
export const DELIVERY_CLASSES = ["parcel", "team"] as const;
export type DeliveryClass = (typeof DELIVERY_CLASSES)[number];

/**
 * How a piece is sold (data-model.md D7): "made_to_order" can always be ordered, as the workshop
 * makes it; "from_stock" is sold out when its stock reaches 0 (Adel, 25 Dec 2026).
 */
export const SOLD_AS = ["made_to_order", "from_stock"] as const;
export type SoldAs = (typeof SOLD_AS)[number];

/** The longest lead time the owner can set, in weeks (data-model.md D7). */
export const LEAD_TIME_MAX_WEEKS = 52;

/**
 * A product's Casamia details (data-model.md D7): how it is sold; the lead time in whole weeks,
 * shown while a piece is not ready to ship; how it is delivered; and its care notes, whose Arabic
 * comes from the translation editor like the product's name. One per product
 * (src/links/product-detail.ts).
 * The database itself refuses a lead time outside 0–52 or not whole. The column takes fractions
 * so that 2.5 is refused, not rounded to 3 as an integer column would do.
 */
export const ProductDetail = model
  .define("product_detail", {
    id: model.id({ prefix: "pdet" }).primaryKey(),
    sold_as: model.enum([...SOLD_AS]).default("made_to_order"),
    lead_time_weeks: model.float(),
    delivery_class: model.enum([...DELIVERY_CLASSES]).default("team"),
    care_notes: model.text().translatable().default(""),
  })
  .checks([
    (columns) =>
      `${columns.lead_time_weeks} >= 0 AND ${columns.lead_time_weeks} <= ${String(LEAD_TIME_MAX_WEEKS)} ` +
      `AND ${columns.lead_time_weeks} = trunc(${columns.lead_time_weeks})`,
  ]);
