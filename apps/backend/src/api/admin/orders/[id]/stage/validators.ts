import { z } from "@medusajs/framework/zod";
import { STAGES } from "../../../../../lib/order-stages";

/** Where the person saw the order, and where they move it (contracts/admin-api.md "Stages"). */
export const MoveOrder = z
  .object({
    from: z.enum(STAGES),
    to: z.enum(STAGES),
    /** They have read that a payment asked for is not paid yet, and go on. */
    confirmUnpaid: z.literal(true).optional(),
  })
  .strict();
