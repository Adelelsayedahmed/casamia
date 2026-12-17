import { z } from "@medusajs/framework/zod";

/** The rule a product uses for custom sizes, or null for none (FR-014). */
export const PickCustomSizeRule = z.object({ rule_id: z.string().min(1).nullable() }).strict();

export type PickCustomSizeRuleBody = z.infer<typeof PickCustomSizeRule>;
