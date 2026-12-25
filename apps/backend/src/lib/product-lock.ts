// Our changes to one product run one at a time: "Casamia details" and "Custom size rule" each read
// the product, check it and save, so two at once could give it two records of details, or custom
// sizes on a piece sold from stock (review of the stock choice, 26 Dec 2026).
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";

/** How long a save waits for another on the same product, in seconds. */
const PRODUCT_WAIT = 30;

export function underProductLock<T>(
  container: MedusaContainer,
  productId: string,
  change: () => Promise<T>,
): Promise<T> {
  return container
    .resolve(Modules.LOCKING)
    .execute(`casamia-product:${productId}`, change, { timeout: PRODUCT_WAIT });
}
