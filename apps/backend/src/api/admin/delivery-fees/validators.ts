import { z } from "@medusajs/framework/zod";
import { GOVERNORATES, provinceCode } from "../../../scripts/seed-data/governorates";

const CODES = GOVERNORATES.map((g) => provinceCode(g.isoCode)) as [string, ...string[]];

/**
 * The "Delivery fees" page's save (contracts/admin-api.md, data-model.md "Validation rules"): a
 * fee in whole pounds from 0 to 100,000, or null for none, for any of the 27 governorates, each
 * given once.
 */
export const SetDeliveryFees = z
  .object({
    fees: z
      .array(
        z
          .object({
            code: z.enum(CODES),
            fee: z.number().int().min(0).max(100_000).nullable(),
          })
          .strict(),
      )
      .refine((rows) => new Set(rows.map((row) => row.code)).size === rows.length, {
        error: "Give each governorate once",
      }),
  })
  .strict();

export type SetDeliveryFeesBody = z.infer<typeof SetDeliveryFees>;
