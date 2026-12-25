import { z } from "@medusajs/framework/zod";
import { POUNDS } from "../../../coupon-codes/validators";

/** "Mark delivered": the cash collected on delivery, when money is still to pay (FR-014). */
export const MarkDelivered = z.object({ collected: POUNDS.min(1).optional() }).strict();
