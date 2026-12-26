import { z } from "@medusajs/framework/zod";
import { DAY } from "../coupon-codes/validators";

/** Of this century: a year typed wrong is refused, not worked out. */
const REPORT_DAY = DAY.refine((day) => day.startsWith("20"));

/** The days of a report, the first and the last included (contracts/admin-api.md "Reports"). */
export const ReportQuery = z
  .object({ from: REPORT_DAY, to: REPORT_DAY })
  .strict()
  .refine(({ from, to }) => from <= to);
