// Every new choice (variant) can be ordered while out of stock, because pieces are made to order
// (Adel, 16 Dec 2026; data-model.md ProductVariant.allow_backorder); one added to a product sold
// from stock can't (Adel, 25 Dec 2026). The stock of both is counted (src/lib/sold-as.ts). It is
// set for all the choices one request creates, in that request, also those created with their
// product. It replaced a subscriber that ran one background job per choice (code review of 16 Dec
// 2026). The owner can change it afterwards for one choice; later edits are left alone. Not covered:
// new choices sent inside a change to a product (Medusa's own import does that; its admin does not),
// which Medusa creates without this hook.
//
// On a product with a custom size rule, new choices are also checked against the rule, as changed
// ones are (variant-sizes.ts): Medusa allows one handler per hook.
import type { MedusaContainer, ProductVariantDTO } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { StepResponse } from "@medusajs/framework/workflows-sdk";
import {
  createProductVariantsWorkflow,
  deleteInventoryItemWorkflow,
} from "@medusajs/medusa/core-flows";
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

/** The stock records of these choices. */
async function stockRecordsOf(container: MedusaContainer, variantIds: string[]): Promise<string[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product_variant",
    fields: ["inventory_items.inventory_item_id"],
    filters: { id: variantIds },
  });
  return (data as unknown as { inventory_items: { inventory_item_id: string }[] }[]).flatMap(
    (variant) => variant.inventory_items.map((link) => link.inventory_item_id),
  );
}

createProductVariantsWorkflow.hooks.productVariantsCreated(
  async ({ product_variants }, { container }) => {
    const productIds = productIdsOf(product_variants);
    // First, so a refused choice leaves no stock record behind.
    await checkProducts(container, productIds);
    const fromStock = await soldFromStock(container, productIds);
    const uncounted = idsOf(product_variants.filter((variant) => !variant.manage_inventory));
    for (const soldAs of ["made_to_order", "from_stock"] as const) {
      const ids = idsOf(
        product_variants.filter(
          (variant) => fromStock.has(variant.product_id as string) === (soldAs === "from_stock"),
        ),
      );
      if (ids.length > 0) await setStockSettings(container, { id: ids }, soldAs);
    }
    return new StepResponse(undefined, uncounted);
  },
  // The request failed after this: Medusa takes back the choices and the stock records it made
  // itself; the ones made here go too, or their SKUs could not be used again.
  async (uncounted, { container }) => {
    if (uncounted === undefined || uncounted.length === 0) return;
    const records = await stockRecordsOf(container, uncounted);
    await deleteInventoryItemWorkflow(container).run({ input: records });
  },
);
