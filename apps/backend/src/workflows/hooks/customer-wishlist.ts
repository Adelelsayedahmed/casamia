// A deleted customer's wishlist goes with them (data-model.md D22). Medusa's own product delete
// removes the product's links, and with them its saved pieces (src/links/wishlist-product.ts);
// its customer delete removes none, so this hook removes the customer's saved pieces.
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { deleteCustomersWorkflow } from "@medusajs/medusa/core-flows";
import WishlistCustomerLink from "../../links/wishlist-customer";
import { removeItems } from "../wishlist";

deleteCustomersWorkflow.hooks.customersDeleted(async ({ ids }, { container }) => {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: WishlistCustomerLink.entryPoint,
    fields: ["wishlist_item_id"],
    filters: { customer_id: ids },
  });
  const items = (data as { wishlist_item_id: string }[]).map((link) => link.wishlist_item_id);
  if (items.length > 0) await removeItems(container, items);
});
