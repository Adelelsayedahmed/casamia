// "How it is sold" on a product's "Casamia details" panel (Adel, 25 Dec 2026), as Medusa's own
// stock settings on its choices (variants). Made to order: "Allow backorder" is ticked, so a choice
// can be ordered with none in stock. Sold from stock: it is unticked, so a choice is sold out at 0.
// The stock is counted either way ("Managed inventory", which Medusa's form for a new product leaves
// unticked; data-model.md ProductVariant.manage_inventory): each order then reserves its pieces, so
// a product can be switched while orders for it are open.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows";
import type { SoldAs } from "../modules/product-detail/models/product-detail";

const STOCK_SETTINGS: Record<SoldAs, { allow_backorder: boolean; manage_inventory: true }> = {
  made_to_order: { allow_backorder: true, manage_inventory: true },
  from_stock: { allow_backorder: false, manage_inventory: true },
};

/** Sets the choices: every one of a product, or the ones with these ids. */
export async function setStockSettings(
  container: MedusaContainer,
  selector: { product_id: string } | { id: string[] },
  soldAs: SoldAs,
): Promise<void> {
  await updateProductVariantsWorkflow(container).run({
    input: { selector, update: STOCK_SETTINGS[soldAs] },
  });
}

const refused = (message: string) => new MedusaError(MedusaError.Types.INVALID_DATA, message);

interface OpenOrder {
  display_id: number;
  items: { variant_id: string | null; quantity: number; detail: { fulfilled_quantity: number } }[];
}

/**
 * Refuses to start counting a choice that was not counted until now ("Managed inventory" unticked by
 * hand, or made before every new choice was counted) when that would go wrong:
 * - an order waits for it: Medusa delivers a counted piece only from what it reserved as the order
 *   was placed, so the order could never be marked delivered;
 * - the Inventory page still has the record of an earlier count with its SKU, which Medusa keeps
 *   when "Managed inventory" is unticked and can't make twice.
 */
export async function checkCanCount(container: MedusaContainer, productId: string): Promise<void> {
  const variants = await container
    .resolve(Modules.PRODUCT)
    .listProductVariants({ product_id: productId }, { select: ["id", "sku", "manage_inventory"] });
  const uncounted = variants.filter((variant) => !variant.manage_inventory);
  if (uncounted.length === 0) return;
  const ids = uncounted.map((variant) => variant.id);
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["display_id", "items.variant_id", "items.quantity", "items.detail.fulfilled_quantity"],
    filters: { canceled_at: null, items: { variant_id: ids } },
  });
  const waiting = (data as unknown as OpenOrder[])
    .filter(({ items }) =>
      items.some(
        (item) =>
          ids.includes(item.variant_id as string) && item.detail.fulfilled_quantity < item.quantity,
      ),
    )
    .map((order) => order.display_id)
    .sort((a, b) => a - b);
  if (waiting.length > 0) {
    throw refused(
      `Not saved: this product's stock was not counted when these orders were placed: ` +
        `${waiting.join(", ")}. Mark them delivered or cancel them first, then save again.`,
    );
  }
  const skus = uncounted.flatMap((variant) => (variant.sku === null ? [] : [variant.sku]));
  if (skus.length === 0) return;
  const left = await container
    .resolve(Modules.INVENTORY)
    .listInventoryItems({ sku: skus }, { select: ["sku"] });
  if (left.length > 0) {
    throw refused(
      `Not saved: the Inventory page still has an old record with the SKU ` +
        `${left.map((item) => item.sku).join(", ")}. Delete it there, then save again.`,
    );
  }
}
