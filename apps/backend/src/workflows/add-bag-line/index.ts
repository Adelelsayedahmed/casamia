// Adds a piece to the bag (feature 003, research R3): the only way in, so prices, quantities and
// sizes are checked in one place. A standard choice goes in at Medusa's calculated price (the
// sale's while a sale runs); a custom size at the price 002's rule gives (data-model.md
// `LineItem.is_custom_price`), never a price from the browser (SC-003). A piece already in the bag
// in the same size raises that line's quantity instead (FR-003). Reading the bag, deciding and
// writing all happen under the bag's lock, the one Medusa's own cart workflows take (they skip it
// when run inside this one), so two adds at once both count and stock is checked against the
// bag as it is (review finding 4).
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  acquireLockStep,
  addToCartWorkflow,
  releaseLockStep,
  updateLineItemInCartWorkflow,
} from "@medusajs/medusa/core-flows";
import type { Refusal } from "../../lib/bag-answers";
import { type CustomSize, matchingLine, soldOut } from "../../lib/bag-check";
import {
  customPriceOf,
  factsOf,
  readAvailable,
  readCart,
  readPieces,
  toBagLine,
} from "../bag-check/facts";

export interface AddBagLineInput {
  cart_id: string;
  variant_id: string;
  quantity: number;
  custom_size: CustomSize | null;
}

/** A line's quantity raised; a custom size's price worked out again with it. */
interface Merge {
  item_id: string;
  quantity: number;
  unit_price: number | null;
}

/** A new line (data-model.md D25 `LineItem.metadata`). */
interface NewLine {
  variant_id: string;
  quantity: number;
  unit_price?: number;
  metadata: Record<string, unknown>;
}

/** What adding does: refuse, raise a line, or add one. */
export interface BagLinePlan {
  refused: Refusal | null;
  merge: Merge | null;
  add: NewLine | null;
}

const refused = (refusal: Refusal): BagLinePlan => ({ refused: refusal, merge: null, add: null });

/** The product of a choice, if there is such a choice. */
async function productOf(container: MedusaContainer, variantId: string) {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "variant", fields: ["id", "product_id"], filters: { id: variantId } });
  const variants: unknown[] = data;
  return (variants as { product_id: string }[])[0]?.product_id;
}

/** Reads the bag and the piece, and decides (contracts/store-api.md "bag-lines" errors). */
export async function planBagLine(
  container: MedusaContainer,
  input: AddBagLineInput,
): Promise<BagLinePlan> {
  const cart = await readCart(container, input.cart_id);
  if (cart === null) return refused("no_bag");
  const productId = await productOf(container, input.variant_id);
  const [pieces, available] = await Promise.all([
    readPieces(container, cart, productId === undefined ? [] : [productId]),
    readAvailable(container, cart, [input.variant_id]),
  ]);
  const piece = pieces.get(productId as string);
  const size = input.custom_size;
  const facts = factsOf(cart, piece, input.variant_id, null, available[input.variant_id] as number);
  if (!facts.shown || piece === undefined) return refused("not_found");
  let unitPrice = facts.price as number;
  if (size !== null) {
    if (!piece.custom_size_rule) return refused("no_rule");
    const price = customPriceOf(piece, input.variant_id, size);
    if (price === null) return refused("outside_limits");
    unitPrice = price;
  }
  const line = matchingLine(cart.items.map(toBagLine), input.variant_id, size);
  const quantity = (line?.quantity ?? 0) + input.quantity;
  if (quantity > 99) return refused("line_full");
  if (soldOut(facts.stock, quantity)) return refused("sold_out");
  if (line !== undefined) {
    return {
      refused: null,
      merge: { item_id: line.id, quantity, unit_price: size === null ? null : unitPrice },
      add: null,
    };
  }
  const custom =
    size === null
      ? null
      : {
          length_cm: size.lengthCm,
          width_cm: size.widthCm,
          height_cm: size.heightCm,
          rule_id: piece.custom_size_rule?.id,
        };
  return {
    refused: null,
    merge: null,
    add: {
      variant_id: input.variant_id,
      quantity,
      ...(custom === null ? {} : { unit_price: unitPrice }),
      metadata: {
        price_when_added: unitPrice,
        // When it went into the bag, for the order's list (data-model.md D28).
        added_at: new Date().toISOString(),
        ...(custom === null ? {} : { custom_size: custom }),
      },
    },
  };
}

export const planBagLineStep = createStep(
  "plan-bag-line",
  async (input: AddBagLineInput, { container }) =>
    new StepResponse(await planBagLine(container, input)),
);

/** Adds the piece, or raises its line, and answers the plan (its `refused` when nothing changed). */
export const addBagLineWorkflow = createWorkflow("add-bag-line", (input: AddBagLineInput) => {
  acquireLockStep({ key: input.cart_id, timeout: 2, ttl: 10 });
  const plan = planBagLineStep(input);
  when("raise-bag-line", { plan }, ({ plan }) => plan.merge !== null).then(() => {
    const update = transform({ input, plan }, ({ input, plan }) => {
      const merge = plan.merge as Merge;
      return {
        cart_id: input.cart_id,
        item_id: merge.item_id,
        update: {
          quantity: merge.quantity,
          ...(merge.unit_price === null ? {} : { unit_price: merge.unit_price }),
        },
      };
    });
    updateLineItemInCartWorkflow.runAsStep({ input: update });
  });
  when("add-bag-line", { plan }, ({ plan }) => plan.add !== null).then(() => {
    const add = transform({ input, plan }, ({ input, plan }) => ({
      cart_id: input.cart_id,
      items: [plan.add as NewLine],
    }));
    addToCartWorkflow.runAsStep({ input: add });
  });
  releaseLockStep({ key: input.cart_id });
  return new WorkflowResponse(plan);
});
