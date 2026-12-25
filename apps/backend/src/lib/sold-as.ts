// "How it is sold" on a product's "Casamia details" panel (Adel, 25 Dec 2026), as Medusa's own
// stock settings on its choices (variants). Made to order: "Allow backorder" is ticked, so a choice
// can be ordered with none in stock. Sold from stock: it is unticked and the stock is counted
// ("Managed inventory", which Medusa's form for a new product leaves unticked), so a choice is sold
// out at 0. A choice whose stock was not counted gets its place on the Inventory page.
import type { MedusaContainer } from "@medusajs/framework/types";
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows";
import type { SoldAs } from "../modules/product-detail/models/product-detail";

const STOCK_SETTINGS: Record<SoldAs, { allow_backorder: boolean; manage_inventory?: true }> = {
  made_to_order: { allow_backorder: true },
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
