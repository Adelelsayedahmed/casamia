import { z } from "@medusajs/framework/zod";
import { CONTROL_IN_NOTE, VISIBLE } from "../../../lib/typed-text";
import { CONDITIONS, MOST, STATUSES } from "../../../modules/return-request/values";
import { POUNDS } from "../coupon-codes/validators";
import { Seen } from "../orders/[id]/refunds/validators";

/** One status, or all that are not over; a page of them. */
export const ListReturns = z
  .object({
    status: z.enum(STATUSES).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();

/** Declined with a reason, which the customer reads. */
export const DeclineReturn = z
  .object({
    answer: z
      .string()
      .trim()
      .max(MOST)
      .refine((text) => VISIBLE.test(text) && !CONTROL_IN_NOTE.test(text)),
  })
  .strict();

/** Every piece of it, with its condition and whether it can be sold again. */
export const ReceiveReturn = z
  .object({
    items: z
      .array(
        z
          .object({
            lineId: z.string().min(1),
            condition: z.enum(CONDITIONS),
            sellAgain: z.boolean(),
          })
          .strict(),
      )
      .min(1)
      .max(200),
  })
  .strict();

/** What the Owner settles it at, and the money as they saw it. */
export const SettleReturn = z
  .object({ amount: POUNDS.min(0), seen: Seen.extend({ stillToPay: POUNDS.min(0) }).strict() })
  .strict();
