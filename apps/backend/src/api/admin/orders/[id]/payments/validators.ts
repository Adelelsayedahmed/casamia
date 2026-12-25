import { z } from "@medusajs/framework/zod";
import { egyptDay } from "../../../../../lib/egypt-days";
import { RECORDED_WAYS } from "../../../../../lib/order-payments";
import { DAY, POUNDS } from "../../../coupon-codes/validators";

/**
 * A payment the team took by hand (contracts/admin-api.md, data-model.md D30): how, whole pounds
 * from 1 (up to what is still to pay, checked under the order's lock), the day it was paid (today
 * or earlier, Egypt time) and a note of up to 500 characters, kept empty as none.
 */
export const RecordPayment = z
  .object({
    way: z.enum(RECORDED_WAYS),
    amount: POUNDS.min(1),
    paidOn: DAY.refine((day) => day <= egyptDay(new Date()), {
      error: "A payment is paid today or earlier",
    }),
    note: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((note) => (note === undefined || note === "" ? null : note)),
  })
  .strict();
