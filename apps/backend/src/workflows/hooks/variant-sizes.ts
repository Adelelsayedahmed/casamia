// When a choice's (variant's) sizes or prices change, its product's custom size rule must still
// work (FR-014, data-model.md "Validation rules"): the change is refused, and undone, when a size
// lacks a side the rule needs or two sizes measure the same at different prices. As a hook of
// Medusa's own save it covers the variant page, the bulk editor and imports alike. New choices are
// checked in variant-defaults.ts: Medusa allows one handler per hook.
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows";
import { checkProducts } from "../../lib/sized-products";

/** The products of these choices, each once. */
export const productIdsOf = (variants: { product_id?: string | null }[]): string[] => [
  ...new Set(variants.flatMap((variant) => variant.product_id ?? [])),
];

updateProductVariantsWorkflow.hooks.productVariantsUpdated(
  async ({ product_variants }, { container }) => {
    await checkProducts(container, productIdsOf(product_variants));
  },
);
