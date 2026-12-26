// The bag check (feature 003, research R4): run whenever the bag or checkout opens, and before an
// order is placed. Each line that can still be ordered gets today's price: Medusa's calculated
// price (prices the owner changed, sales started or ended) or its custom size priced again from
// its rule. Lines that can no longer be ordered are marked and keep their price.
//
// Medusa's own full refresh (`refreshCartItemsWorkflow` with `force_refresh`) refuses the whole bag
// once one line's product is unpublished, so the prices are worked out here, for the lines still
// shown, and Medusa then refreshes what depends on them (promotions, the payment collection).
//
// The check also keeps the bag's delivery fee (research R5, FR-011): the chosen governorate's
// shipping option as the bag's one shipping method, at today's fee, or none when the governorate
// has no fee. Last, it keeps the bag's codes (research R4 step 4, R12, R19): the shopper's one code
// while it can be used, and the free-delivery offer whose conditions hold, each discount rounded to
// the pound. The shopper's code is kept on the bag itself (data-model.md D27 `Cart.metadata.code`),
// as Medusa drops a code that takes nothing off.
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { ContainerRegistrationKeys, PromotionActions } from "@medusajs/framework/utils";
import {
  addShippingMethodToCartWorkflow,
  refreshCartItemsWorkflow,
  refreshCartShippingMethodsWorkflow,
  removeShippingMethodFromCartStep,
  updateCartPromotionsWorkflow,
  updateCartsStep,
  updateLineItemsStep,
} from "@medusajs/medusa/core-flows";
import { madeToOrder, type Unavailable, unavailableOf } from "../../lib/bag-check";
import { type CodesPlan, planCodes } from "../../lib/bag-codes";
import { lineTotal, pieces } from "../../lib/bag-money";
import { readCodesAndOffers } from "../../lib/codes-and-offers";
import { readGovernorateFees } from "../../lib/delivery-fees";
import type { OfferLine } from "../../lib/delivery-offers";
import { roundCouponStep } from "../hooks/round-coupon";
import { type CartRecord, readCart, readLineFacts, toBagLine } from "./facts";

/** What the check found about a line, for the bag's answer. */
export interface LineCheck {
  unavailable: Unavailable | null;
  /** The workshop makes it; false when it is ready to ship. */
  madeToOrder: boolean;
  /** The product's lead time, for a line the workshop makes; null when ready to ship. */
  leadTimeWeeks: number | null;
}

export interface BagCheck {
  /** False for a bag that does not exist or was ordered: nothing to check. */
  found: boolean;
  lines: Record<string, LineCheck>;
  /** The lines whose price is not today's. */
  updates: { selector: { id: string }; data: { unit_price: number } }[];
  delivery: DeliveryPlan;
  codes: CodesPlan;
  /** The bag's metadata with the shopper's new code (D27), or null when the code is the same. */
  metadata: Record<string, unknown> | null;
}

/**
 * The bag check's input: the bag, a code the shopper asks for (null removes theirs), and the plan
 * when the caller has just made it under the bag's lock (the code route), so it is made once.
 */
export interface BagCheckInput {
  cart_id: string;
  coupon?: string | null;
  plan?: BagCheck;
}

/** How the bag's shipping method follows its governorate's fee. */
export interface DeliveryPlan {
  /** Methods that are not the governorate's option. */
  remove: string[];
  /** The governorate's option, when the bag has no method for it yet. */
  add: string | null;
  /** The method's fee is not today's. */
  refresh: boolean;
  /** The bag's governorate while it has a fee: what a free-delivery offer can waive. */
  governorate: string | null;
}

const NOTHING: DeliveryPlan = { remove: [], add: null, refresh: false, governorate: null };
const NO_CODES: CodesPlan = {
  code: null,
  coupon: null,
  waivedBy: null,
  removed: null,
  promoCodes: [],
};

/** The governorate's option and fee for a bag with pieces, then what to change. */
async function planDelivery(container: MedusaContainer, cart: CartRecord): Promise<DeliveryPlan> {
  const province = cart.shipping_address?.province ?? null;
  const fees =
    province === null || cart.items.length === 0 ? [] : await readGovernorateFees(container);
  const row = fees.find((g) => g.code === province);
  // The governorate's own option, while it is on and has a fee (its first, as the fee reads it).
  const fee = row?.fee ?? null;
  const option =
    fee === null ? undefined : { id: (row?.options[0] as { id: string }).id, amount: fee };
  const methods = cart.shipping_methods;
  if (option === undefined) return { ...NOTHING, remove: methods.map((m) => m.id) };
  const kept = methods.find((m) => m.shipping_option_id === option.id);
  return {
    remove: methods.filter((m) => m !== kept).map((m) => m.id),
    add: kept === undefined ? option.id : null,
    refresh: kept !== undefined && kept.amount !== option.amount,
    // A fee of 0 is already free: an offer has nothing to waive.
    governorate: option.amount > 0 ? province : null,
  };
}

/** Each category's parent, for an offer's categories to cover their sub-categories. */
async function readCategoryParents(container: MedusaContainer) {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "product_category", fields: ["id", "parent_category_id"] });
  const records = data as { id: string; parent_category_id: string | null }[];
  return new Map(records.map((category) => [category.id, category.parent_category_id]));
}

/**
 * Reads the bag and its pieces, and decides each line's marks and price, its delivery and its
 * codes. `asked` is a code the shopper asks for, null to remove theirs, undefined to keep it.
 */
export async function planBagCheck(
  container: MedusaContainer,
  cartId: string,
  asked?: string | null,
): Promise<BagCheck> {
  const cart = await readCart(container, cartId);
  if (cart === null) {
    return {
      found: false,
      lines: {},
      updates: [],
      delivery: NOTHING,
      codes: NO_CODES,
      metadata: null,
    };
  }
  const facts = await readLineFacts(container, cart);
  const check: BagCheck = {
    found: true,
    lines: {},
    updates: [],
    delivery: await planDelivery(container, cart),
    codes: NO_CODES,
    metadata: null,
  };
  const orderable: { total: number; group: OfferLine }[] = [];
  for (const item of cart.items) {
    const line = toBagLine(item);
    const fact = facts.get(item.id) as NonNullable<ReturnType<typeof facts.get>>;
    const unavailable = unavailableOf(line, fact);
    const made = unavailable === null && madeToOrder(line, fact.stock);
    check.lines[item.id] = {
      unavailable,
      madeToOrder: made,
      leadTimeWeeks: made ? fact.leadTimeWeeks : null,
    };
    if (unavailable === null && fact.price !== item.unit_price) {
      check.updates.push({ selector: { id: item.id }, data: { unit_price: fact.price as number } });
    }
    if (unavailable === null) {
      orderable.push({ total: lineTotal(fact.price as number, item.quantity), group: fact.group });
    }
  }
  const kept = cart.metadata?.code;
  const current = cart.promotions.map((promotion) => promotion.code);
  // Only the codes this bag holds or asks for, and the offers (review of PR #34, finding 5).
  const { coupons, offers } = await readCodesAndOffers(container, [
    ...current,
    ...(typeof kept === "string" ? [kept] : []),
    ...(typeof asked === "string" ? [asked] : []),
  ]);
  const parents = offers.some((offer) => offer.categoryIds.length > 0)
    ? await readCategoryParents(container)
    : new Map<string, string | null>();
  check.codes = planCodes({
    current,
    kept: typeof kept === "string" ? kept : null,
    asked,
    coupons,
    offers,
    pieces: pieces(orderable.map((line) => line.total)),
    lines: orderable.map((line) => line.group),
    governorate: check.delivery.governorate,
    parents,
    now: new Date(),
  });
  if (check.codes.code !== (kept ?? null)) {
    check.metadata = { ...cart.metadata, code: check.codes.code };
  }
  return check;
}

/**
 * The bag's codes now, after its delivery was kept: whether they are not the ones planned. A bag
 * not found or already ordered has none to change. A code or offer deleted while the bag held it
 * is read as nothing: its link is then dropped with the rest.
 */
export const readCodesStep = createStep(
  "read-bag-codes",
  async (input: { cart_id: string; codes: string[]; found: boolean }, { container }) => {
    if (!input.found) return new StepResponse(false);
    const { data } = await container
      .resolve(ContainerRegistrationKeys.QUERY)
      .graph({ entity: "cart", fields: ["promotions.code"], filters: { id: input.cart_id } });
    // Found: the bag is there, under its lock.
    const [cart] = data as { promotions: ({ code: string } | null | undefined)[] }[];
    // A deleted one counts as a code to drop: Medusa then takes its discount off with the rest.
    const now = (cart as NonNullable<typeof cart>).promotions
      .map((promotion) => promotion?.code ?? null)
      .sort();
    const wanted = [...input.codes].sort();
    return new StepResponse(JSON.stringify(now) !== JSON.stringify(wanted));
  },
);

export const planBagCheckStep = createStep(
  "plan-bag-check",
  async (input: BagCheckInput, { container }) =>
    new StepResponse(input.plan ?? (await planBagCheck(container, input.cart_id, input.coupon))),
);

/** Checks the bag, gives its lines today's prices, keeps its delivery and codes, answers it all. */
export const bagCheckWorkflow = createWorkflow("bag-check", (input: BagCheckInput) => {
  const check = planBagCheckStep(input);
  when("reprice-bag-lines", { check }, ({ check }) => check.updates.length > 0).then(() => {
    const items = transform({ check }, ({ check }) => check.updates);
    updateLineItemsStep({ id: input.cart_id, items });
    refreshCartItemsWorkflow.runAsStep({ input: { cart_id: input.cart_id } });
  });
  when("drop-delivery", { check }, ({ check }) => check.delivery.remove.length > 0).then(() => {
    removeShippingMethodFromCartStep({
      shipping_method_ids: transform({ check }, ({ check }) => check.delivery.remove),
    });
  });
  when("add-delivery", { check }, ({ check }) => check.delivery.add !== null).then(() => {
    addShippingMethodToCartWorkflow.runAsStep({
      input: transform({ check, input }, ({ check, input }) => ({
        cart_id: input.cart_id,
        options: [{ id: check.delivery.add as string }],
      })),
    });
  });
  when("reprice-delivery", { check }, ({ check }) => check.delivery.refresh).then(() => {
    refreshCartShippingMethodsWorkflow.runAsStep({ input: { cart_id: input.cart_id } });
  });
  when("keep-code", { check }, ({ check }) => check.metadata !== null).then(() => {
    updateCartsStep(
      transform({ check, input }, ({ check, input }) => [
        { id: input.cart_id, metadata: check.metadata as Record<string, unknown> },
      ]),
    );
  });
  const changeCodes = readCodesStep(
    transform({ check, input }, ({ check, input }) => ({
      cart_id: input.cart_id,
      codes: check.codes.promoCodes,
      found: check.found,
    })),
  );
  when("apply-codes", { changeCodes }, ({ changeCodes }) => changeCodes).then(() => {
    updateCartPromotionsWorkflow.runAsStep({
      input: transform({ check, input }, ({ check, input }) => ({
        cart_id: input.cart_id,
        promo_codes: check.codes.promoCodes,
        action: PromotionActions.REPLACE,
      })),
    });
  });
  when("round-codes", { check }, ({ check }) => check.found).then(() => {
    roundCouponStep({ cart_id: input.cart_id });
  });
  return new WorkflowResponse(check);
});
