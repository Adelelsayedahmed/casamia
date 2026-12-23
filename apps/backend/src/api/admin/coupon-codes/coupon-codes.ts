// What the coupon code routes share (contracts/admin-api.md "Codes and offers").
import type { CreatePromotionDTO, MedusaContainer } from "@medusajs/framework/types";
import { MedusaError } from "@medusajs/framework/utils";
import {
  codeRow,
  couponOf,
  type CouponCode,
  readPromotions,
  withUses,
} from "../../../lib/codes-and-offers";
import { endOfEgyptDay } from "../../../lib/egypt-days";
import type { NewCouponCodeBody } from "./validators";

/** The code with this id, with its uses, or 404. */
export async function findCoupon(container: MedusaContainer, id: string): Promise<CouponCode> {
  const [record] = await withUses(container, await readPromotions(container, { id }));
  const coupon = record === undefined ? null : couponOf(record);
  if (coupon === null) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This coupon code was not found");
  }
  return coupon;
}

/** The code with this id as the list shows it. */
export const readCodeRow = async (container: MedusaContainer, id: string) =>
  codeRow(await findCoupon(container, id), new Date());

/** The application method for a percentage or an amount, on the pieces only (D19). */
export const codeMethod = (kind: "percent" | "amount", value: number) => ({
  type: kind === "percent" ? ("percentage" as const) : ("fixed" as const),
  value,
  currency_code: "egp",
});

/** A new code's promotion and campaign (data-model.md D19). */
export const couponPromotion = (code: NewCouponCodeBody): CreatePromotionDTO => ({
  code: code.code,
  type: "standard",
  status: "active",
  is_automatic: false,
  is_tax_inclusive: true,
  limit: code.limit,
  application_method: {
    ...codeMethod(code.kind, code.value),
    target_type: "items",
    allocation: "across",
  },
  campaign: {
    name: code.code,
    campaign_identifier: code.code,
    ends_at: code.endsOn === null ? null : endOfEgyptDay(code.endsOn),
  },
  metadata: { min_order: code.minOrder },
});

const orders = (count: number) => (count === 1 ? "1 order" : `${String(count)} orders`);
const uses = (count: number) => (count === 1 ? "1 use" : `${String(count)} uses`);

/** Refuses what a used code cannot change, and a limit below its uses. */
export function refuseUsedChanges(current: CouponCode, next: CouponCode): void {
  const changed =
    next.code !== current.code || next.kind !== current.kind || next.value !== current.value;
  if (current.used > 0 && changed) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `${orders(current.used)} used this code, so only its end date, minimum and limit can change`,
    );
  }
  if (next.limit !== null && next.limit < current.used) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `The limit can't be below the ${uses(current.used)} so far`,
    );
  }
}
