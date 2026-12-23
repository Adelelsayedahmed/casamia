import { z } from "@medusajs/framework/zod";

/** The device's bag, joining the account's (research R11). */
export const JoinBag = z.object({ cart_id: z.string().min(1) });
