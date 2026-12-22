// Every new product can be delivered (feature 003, research R5): one made without a shipping
// profile, in the admin, by an import or by 002's catalogue, gets the default one, which every
// delivery fee's option is on (lib/shipping-profile.ts). One the owner picked is kept.
import { createProductsWorkflow } from "@medusajs/medusa/core-flows";
import { giveDefaultProfile } from "../../lib/shipping-profile";

createProductsWorkflow.hooks.productsCreated(async ({ products }, { container }) => {
  await giveDefaultProfile(
    container,
    products.map((product) => product.id),
  );
});
