// Saving and removing wishlist pieces (data-model.md D22, FR-036). The routes check the piece and
// the customer's wishlist under the customer's lock first, so a piece is saved once.
import type { LinkDefinition, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { createRemoteLinkStep } from "@medusajs/medusa/core-flows";
import { WISHLIST_MODULE } from "../../modules/wishlist";
import type WishlistModuleService from "../../modules/wishlist/service";

const wishlist = (container: MedusaContainer) =>
  container.resolve<WishlistModuleService>(WISHLIST_MODULE);

const createItemStep = createStep(
  "create-wishlist-item",
  async (_input: Record<string, never>, { container }) => {
    const item = await wishlist(container).createWishlistItems({});
    return new StepResponse(item, item.id);
  },
  // Undone when linking fails, so no saved piece is left without its customer and product. Medusa
  // undoes a step that failed itself too, with no id: there is nothing to undo, and deleting by no id
  // empties the table.
  async (id, { container }) => {
    if (id === undefined) return;
    await wishlist(container).deleteWishlistItems(id);
  },
);

/** Saves a piece for the customer: a new item linked to both. */
export const saveToWishlistWorkflow = createWorkflow(
  "save-to-wishlist",
  (input: { customer_id: string; product_id: string }) => {
    const item = createItemStep({});
    const links = transform({ input, item }, ({ input, item }): LinkDefinition[] => [
      {
        [Modules.CUSTOMER]: { customer_id: input.customer_id },
        [WISHLIST_MODULE]: { wishlist_item_id: item.id },
      },
      {
        [Modules.PRODUCT]: { product_id: input.product_id },
        [WISHLIST_MODULE]: { wishlist_item_id: item.id },
      },
    ]);
    createRemoteLinkStep(links);
    return new WorkflowResponse(item);
  },
);

/** Deletes these saved pieces and their links to the customer and the product. */
export async function removeItems(container: MedusaContainer, ids: string[]): Promise<void> {
  await container
    .resolve(ContainerRegistrationKeys.LINK)
    .delete({ [WISHLIST_MODULE]: { wishlist_item_id: ids } });
  await wishlist(container).deleteWishlistItems(ids);
}

const removeItemsStep = createStep(
  "remove-wishlist-items",
  async ({ ids }: { ids: string[] }, { container }) => {
    await removeItems(container, ids);
    return new StepResponse(undefined);
  },
);

/** Removes these saved pieces and their links. */
export const removeFromWishlistWorkflow = createWorkflow(
  "remove-from-wishlist",
  (input: { ids: string[] }) => {
    removeItemsStep(input);
    return new WorkflowResponse(undefined);
  },
);
