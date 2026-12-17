// Every new choice (variant) can be ordered while out of stock, because pieces are made to order
// (Adel, 16 Dec 2026; data-model.md ProductVariant.allow_backorder). It is set for all the choices
// one request creates, in that request, with one update: also those created with their product,
// or by an import. It replaced a subscriber that ran one background job per choice (code review of
// 16 Dec 2026). The owner can untick it afterwards for a one-off piece; later edits are left
// alone.
//
// On a product with a custom size rule, new choices are also checked against the rule, as changed
// ones are (variant-sizes.ts): Medusa allows one handler per hook.
import { Modules } from "@medusajs/framework/utils";
import { createProductVariantsWorkflow } from "@medusajs/medusa/core-flows";
import { checkProducts } from "../../lib/sized-products";
import { productIdsOf } from "./variant-sizes";

createProductVariantsWorkflow.hooks.productVariantsCreated(
  async ({ product_variants }, { container }) => {
    await container
      .resolve(Modules.PRODUCT)
      .updateProductVariants(
        { id: product_variants.map((variant) => variant.id) },
        { allow_backorder: true },
      );
    await checkProducts(container, productIdsOf(product_variants));
  },
);
