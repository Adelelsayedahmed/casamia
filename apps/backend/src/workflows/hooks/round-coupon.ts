// A coupon's discount in whole pounds on every line (feature 003, research R12,
// contracts/pricing.md "Amounts" 3 and 4). Medusa does not round promotion amounts: 10% of 40,792
// gives 4,079.2. After each promotion refresh, the code's discount is worked out again from its
// definition, rounded to the pound, and shared between the lines that carry it.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { refreshCartItemsWorkflow } from "@medusajs/medusa/core-flows";
import { couponDiscount, lineTotal, pieces, shareDiscount } from "../../lib/bag-money";
import { couponOf, readPromotions } from "../../lib/codes-and-offers";

interface Adjusted {
  id: string;
  item_id: string;
  amount: number;
}

interface CartLines {
  items: {
    id: string;
    unit_price: number;
    quantity: number;
    adjustments: { id: string; code: string | null; amount: number | string }[];
  }[];
}

/**
 * Sets each coupon adjustment of the bag to its line's share in whole pounds; answers the amounts
 * it replaced, to put back if a later step fails. Codes that are not the page's coupons are left.
 */
export async function roundCoupon(container: MedusaContainer, cartId: string): Promise<Adjusted[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: [
      "items.id",
      "items.unit_price",
      "items.quantity",
      "items.adjustments.id",
      "items.adjustments.code",
      "items.adjustments.amount",
    ],
    filters: { id: cartId },
  });
  const carts: unknown[] = data;
  const byCode = new Map<string, { adjustment: Adjusted; total: number }[]>();
  // The bag is there: the bag check found it, and Medusa is refreshing it.
  for (const item of (carts[0] as CartLines).items) {
    for (const adjustment of item.adjustments) {
      const code = String(adjustment.code);
      const lines = byCode.get(code) ?? [];
      lines.push({
        adjustment: { id: adjustment.id, item_id: item.id, amount: Number(adjustment.amount) },
        total: lineTotal(item.unit_price, item.quantity),
      });
      byCode.set(code, lines);
    }
  }
  if (byCode.size === 0) return [];
  const coupons = (await readPromotions(container, { code: [...byCode.keys()] }))
    .map(couponOf)
    .filter((coupon) => coupon !== null);
  const before: Adjusted[] = [];
  const after: Adjusted[] = [];
  for (const coupon of coupons) {
    const lines = byCode.get(coupon.code) as { adjustment: Adjusted; total: number }[];
    const totals = lines.map((line) => line.total);
    const shares = shareDiscount(couponDiscount(coupon.kind, coupon.value, pieces(totals)), totals);
    lines.forEach(({ adjustment }, at) => {
      if (adjustment.amount === shares[at]) return;
      before.push(adjustment);
      after.push({ ...adjustment, amount: shares[at] as number });
    });
  }
  if (after.length > 0) await container.resolve(Modules.CART).upsertLineItemAdjustments(after);
  return before;
}

/** Puts back the amounts a rounding replaced. */
async function putBack(before: Adjusted[] | undefined, container: MedusaContainer) {
  if (before === undefined || before.length === 0) return;
  await container.resolve(Modules.CART).upsertLineItemAdjustments(before);
}

/** The rounding as a step, after the bag check applies or takes off codes. */
export const roundCouponStep = createStep(
  "round-coupon",
  async (input: { cart_id: string }, { container }) =>
    new StepResponse(undefined, await roundCoupon(container, input.cart_id)),
  async (before, { container }) => putBack(before, container),
);

// Every refresh of the bag's lines (adding, quantities, address, delivery) refreshes its
// promotions: round them before Medusa refreshes the payment collection from the totals.
refreshCartItemsWorkflow.hooks.beforeRefreshingPaymentCollection(
  async ({ input }, { container }) =>
    new StepResponse(undefined, await roundCoupon(container, input.cart_id)),
  async (before, { container }) => putBack(before, container),
);
