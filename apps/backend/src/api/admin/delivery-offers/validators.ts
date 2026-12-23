import { z } from "@medusajs/framework/zod";
import { GOVERNORATES, provinceCode } from "../../../scripts/seed-data/governorates";
import { DAY, OWNER_CODE, POUNDS } from "../coupon-codes/validators";

const CODES = GOVERNORATES.map((g) => provinceCode(g.isoCode)) as [string, ...string[]];

const fields = {
  /** For the team (data-model.md D26a). */
  name: z.string().trim().min(1).max(60),
  code: OWNER_CODE.nullable(),
  minOrder: POUNDS.min(0).nullable(),
  governorates: z.array(z.enum(CODES)),
  startsOn: DAY.nullable(),
  endsOn: DAY.nullable(),
  categoryIds: z.array(z.string().min(1)),
  collectionIds: z.array(z.string().min(1)),
};

export const DATES_IN_ORDER = "The start must be on or before the end";

const inOrder = (dates: { startsOn?: string | null; endsOn?: string | null }) =>
  dates.startsOn == null || dates.endsOn == null || dates.startsOn <= dates.endsOn;

/** A new free-delivery offer (contracts/admin-api.md "Checks"): every condition optional. */
export const NewDeliveryOffer = z
  .object({
    name: fields.name,
    code: fields.code.default(null),
    minOrder: fields.minOrder.default(null),
    governorates: fields.governorates.default([]),
    startsOn: fields.startsOn.default(null),
    endsOn: fields.endsOn.default(null),
    categoryIds: fields.categoryIds.default([]),
    collectionIds: fields.collectionIds.default([]),
  })
  .strict()
  .refine(inOrder, { error: DATES_IN_ORDER, path: ["startsOn"] });

/** An offer's changes; what is left out stays as it is. */
export const ChangeDeliveryOffer = z.object(fields).partial().strict();

export type NewDeliveryOfferBody = z.infer<typeof NewDeliveryOffer>;
export type ChangeDeliveryOfferBody = z.infer<typeof ChangeDeliveryOffer>;
