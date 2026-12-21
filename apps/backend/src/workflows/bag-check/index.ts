// The bag check (feature 003, research R4): run whenever the bag or checkout opens, and before an
// order is placed. Each line that can still be ordered gets today's price: Medusa's calculated
// price (prices the owner changed, sales started or ended) or its custom size priced again from
// its rule. Lines that can no longer be ordered are marked and keep their price.
//
// Medusa's own full refresh (`refreshCartItemsWorkflow` with `force_refresh`) refuses the whole bag
// once one line's product is unpublished, so the prices are worked out here, for the lines still
// shown, and Medusa then refreshes what depends on them (promotions, the payment collection).
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { refreshCartItemsWorkflow, updateLineItemsStep } from "@medusajs/medusa/core-flows";
import { madeToOrder, type Unavailable, unavailableOf } from "../../lib/bag-check";
import { readCart, readLineFacts, toBagLine } from "./facts";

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
}

/** Reads the bag and its pieces, and decides each line's marks and price. */
export async function planBagCheck(container: MedusaContainer, cartId: string): Promise<BagCheck> {
  const cart = await readCart(container, cartId);
  if (cart === null) return { found: false, lines: {}, updates: [] };
  const facts = await readLineFacts(container, cart);
  const check: BagCheck = { found: true, lines: {}, updates: [] };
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
  return new WorkflowResponse(check);
});
