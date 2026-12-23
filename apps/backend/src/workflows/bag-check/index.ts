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
// has no fee.
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  addShippingMethodToCartWorkflow,
  refreshCartItemsWorkflow,
  refreshCartShippingMethodsWorkflow,
  removeShippingMethodFromCartStep,
  updateLineItemsStep,
} from "@medusajs/medusa/core-flows";
import { madeToOrder, type Unavailable, unavailableOf } from "../../lib/bag-check";
import { readGovernorateFees } from "../../lib/delivery-fees";
import { type CartRecord, readCart, readLineFacts, toBagLine } from "./facts";

/** What the check found about a line, for the bag's answer. */
export interface LineCheck {
  unavailable: Unavailable | null;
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
}

/** How the bag's shipping method follows its governorate's fee. */
export interface DeliveryPlan {
  /** Methods that are not the governorate's option. */
  remove: string[];
  /** The governorate's option, when the bag has no method for it yet. */
  add: string | null;
  /** The method's fee is not today's. */
  refresh: boolean;
}

const NOTHING: DeliveryPlan = { remove: [], add: null, refresh: false };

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
  };
}

/** Reads the bag and its pieces, and decides each line's marks and price. */
export async function planBagCheck(container: MedusaContainer, cartId: string): Promise<BagCheck> {
  const cart = await readCart(container, cartId);
  if (cart === null) return { found: false, lines: {}, updates: [], delivery: NOTHING };
  const facts = await readLineFacts(container, cart);
  const check: BagCheck = {
    found: true,
    lines: {},
    updates: [],
    delivery: await planDelivery(container, cart),
  };
  for (const item of cart.items) {
    const line = toBagLine(item);
    const fact = facts.get(item.id) as NonNullable<ReturnType<typeof facts.get>>;
    const unavailable = unavailableOf(line, fact);
    check.lines[item.id] = {
      unavailable,
      leadTimeWeeks:
        unavailable === null && madeToOrder(line, fact.stock) ? fact.leadTimeWeeks : null,
    };
    if (unavailable === null && fact.price !== item.unit_price) {
      check.updates.push({ selector: { id: item.id }, data: { unit_price: fact.price as number } });
    }
  }
  return check;
}

export const planBagCheckStep = createStep(
  "plan-bag-check",
  async (input: { cart_id: string }, { container }) =>
    new StepResponse(await planBagCheck(container, input.cart_id)),
);

/** Checks the bag, gives its lines today's prices, and answers the marks. */
export const bagCheckWorkflow = createWorkflow("bag-check", (input: { cart_id: string }) => {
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
  return new WorkflowResponse(check);
});
