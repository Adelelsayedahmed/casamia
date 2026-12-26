import { z } from "@medusajs/framework/zod";
import { SHOWN } from "../../../lib/order-stages";

/** Which orders, and which page of them (contracts/admin-api.md "Lists"). */
export const OrderStagesQuery = z
  .object({
    stage: z.enum(SHOWN).optional(),
    late: z
      .literal("true")
      .transform(() => true)
      .optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();
