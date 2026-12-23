import { z } from "@medusajs/framework/zod";
import { isDay } from "../../../lib/egypt-days";
import { WHOLE_POUNDS } from "../../checks/whole-pounds";

/** The owner's code: letters and digits, 3 to 20, kept upper case (data-model.md D19). */
export const OWNER_CODE = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9]{3,20}$/, { error: "A code is 3 to 20 letters and digits" })
  .transform((code) => code.toUpperCase());

/** A day the owner picks, YYYY-MM-DD, Egypt time. */
export const DAY = z.string().refine(isDay, { error: "A day is written YYYY-MM-DD" });

/** An amount in whole pounds (FR-003): piasters are refused with the shop's own words. */
export const POUNDS = z.number().int({ error: WHOLE_POUNDS });

const fields = {
  code: OWNER_CODE,
  kind: z.enum(["percent", "amount"]),
  value: POUNDS.min(1),
  endsOn: DAY.nullable(),
  minOrder: POUNDS.min(0).nullable(),
  limit: z.number().int().min(1).nullable(),
};

export const PERCENT_LIMIT = "A percentage is 1 to 100";

/** A new coupon code (contracts/admin-api.md "Checks"). */
export const NewCouponCode = z
  .object(fields)
  .strict()
  .refine((code) => code.kind !== "percent" || code.value <= 100, {
    error: PERCENT_LIMIT,
    path: ["value"],
  });

/** A code's changes; what is left out stays as it is. */
export const ChangeCouponCode = z.object(fields).partial().strict();

export type NewCouponCodeBody = z.infer<typeof NewCouponCode>;
export type ChangeCouponCodeBody = z.infer<typeof ChangeCouponCode>;
