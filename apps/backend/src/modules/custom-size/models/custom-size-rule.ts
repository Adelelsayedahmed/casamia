import { model } from "@medusajs/framework/utils";

/** What a size is measured by: width × length, or length × width × height. */
export const MEASURES = ["area", "volume"] as const;
export type Measure = (typeof MEASURES)[number];

/** How the price moves between two standard sizes (contracts/pricing.md). */
export const PRICE_METHODS = ["next_size_up", "straight_line"] as const;
export type PriceMethod = (typeof PRICE_METHODS)[number];

/**
 * A custom size rule (data-model.md "Custom size rules", docs/decisions.md Products): what the
 * customer sets, how the price moves, and the smallest and biggest size per side in whole cm,
 * both allowed. The name is for the back office only. Many products use one rule
 * (src/links/product-custom-size-rule.ts). The database itself refuses a smallest size above the
 * biggest, and a height on an area rule or none on a volume rule.
 */
export const CustomSizeRule = model
  .define("custom_size_rule", {
    id: model.id({ prefix: "csrule" }).primaryKey(),
    name: model.text(),
    measure: model.enum([...MEASURES]),
    price_method: model.enum([...PRICE_METHODS]),
    width_min_cm: model.number(),
    width_max_cm: model.number(),
    length_min_cm: model.number(),
    length_max_cm: model.number(),
    height_min_cm: model.number().nullable(),
    height_max_cm: model.number().nullable(),
  })
  .checks([
    {
      name: "custom_size_rule_limits",
      expression: (c) =>
        `${c.width_min_cm} BETWEEN 1 AND ${c.width_max_cm} ` +
        `AND ${c.length_min_cm} BETWEEN 1 AND ${c.length_max_cm}`,
    },
    {
      // "IS TRUE": without it a missing height would leave the check undecided, which passes.
      name: "custom_size_rule_height",
      expression: (c) =>
        `(${c.measure} = 'area' AND ${c.height_min_cm} IS NULL AND ${c.height_max_cm} IS NULL) ` +
        `OR (${c.measure} = 'volume' AND ${c.height_min_cm} BETWEEN 1 AND ${c.height_max_cm}) IS TRUE`,
    },
  ]);
