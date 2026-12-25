// Every new choice (variant) can be ordered while out of stock, because pieces are made to order
// (Adel, 16 Dec 2026; data-model.md ProductVariant.allow_backorder); one added to a product sold
// from stock can't, and its stock is counted (Adel, 25 Dec 2026; src/lib/sold-as.ts). It is set for
// all the choices one request creates, in that request: also those created with their product, or
// by an import. It replaced a subscriber that ran one background job per choice (code review of
// 16 Dec 2026). The owner can change it afterwards for one choice; later edits are left alone.
//
// On a product with a custom size rule, new choices are also checked against the rule, as changed
// ones are (variant-sizes.ts): Medusa allows one handler per hook.
import type { MedusaContainer, ProductVariantDTO } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createProductVariantsWorkflow } from "@medusajs/medusa/core-flows";
import { setStockSettings } from "../../lib/sold-as";
import { checkProducts } from "../../lib/sized-products";
import type { SoldAs } from "../../modules/product-detail/models/product-detail";
import { productIdsOf } from "./variant-sizes";

/** The products among these that are sold from stock. */
async function soldFromStock(
  container: MedusaContainer,
  productIds: string[],
): Promise<Set<string>> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: ["id", "product_detail.sold_as"],
    filters: { id: productIds },
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const records: unknown[] = data;
  return new Set(
    (records as { id: string; product_detail?: { sold_as: SoldAs } | null }[])
      .filter((product) => product.product_detail?.sold_as === "from_stock")
      .map((product) => product.id),
  );
}

const idsOf = (variants: ProductVariantDTO[]) => variants.map((variant) => variant.id);

createProductVariantsWorkflow.hooks.productVariantsCreated(
  async ({ product_variants }, { container }) => {
    const productIds = productIdsOf(product_variants);
    const fromStock = await soldFromStock(container, productIds);
    const counted = product_variants.filter((v) => fromStock.has(v.product_id as string));
    const made = product_variants.filter((v) => !fromStock.has(v.product_id as string));
    if (made.length > 0) {
      await container
        .resolve(Modules.PRODUCT)
        .updateProductVariants({ id: idsOf(made) }, { allow_backorder: true });
    }
    if (counted.length > 0) {
      await setStockSettings(container, { id: idsOf(counted) }, "from_stock");
    }
    await checkProducts(container, productIds);
  },
);
