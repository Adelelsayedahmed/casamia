import { z } from "@medusajs/framework/zod";
import { MEASURES, PRICE_METHODS } from "../../../modules/custom-size/models/custom-size-rule";

/** A side's smallest or biggest size: whole cm, up to 10 m so a slip of the finger is caught. */
const cm = z.number().int().min(1).max(1000);

/** The smallest size of a side must not be above its biggest. */
const inOrder = (min: number | null, max: number | null) =>
  min === null || max === null || min <= max;

/**
 * A custom size rule from the "Custom size rules" page (data-model.md "Custom size rules"): both
 * limits of every side the rule uses, with a height for a rule by volume only.
 */
export const SetCustomSizeRule = z
  .object({
    name: z.string().trim().min(1).max(60),
    measure: z.enum(MEASURES),
    price_method: z.enum(PRICE_METHODS),
    width_min_cm: cm,
    width_max_cm: cm,
    length_min_cm: cm,
    length_max_cm: cm,
    height_min_cm: cm.nullable().default(null),
    height_max_cm: cm.nullable().default(null),
  })
  .strict()
  .refine((rule) => inOrder(rule.width_min_cm, rule.width_max_cm), {
    error: "The smallest width is above the biggest",
  })
  .refine((rule) => inOrder(rule.length_min_cm, rule.length_max_cm), {
    error: "The smallest length is above the biggest",
  })
  .refine((rule) => inOrder(rule.height_min_cm, rule.height_max_cm), {
    error: "The smallest height is above the biggest",
  })
  .refine(
    (rule) =>
      rule.measure === "area"
        ? rule.height_min_cm === null && rule.height_max_cm === null
        : rule.height_min_cm !== null && rule.height_max_cm !== null,
    { error: "A rule by volume needs a smallest and a biggest height; a rule by area has none" },
  );

export type SetCustomSizeRuleBody = z.infer<typeof SetCustomSizeRule>;
