// Where new orders are emailed (data-model.md D24): the address the owner set on the "Casamia
// settings" panel, kept in `Store.metadata.orders_email`, else the owner's account email.
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";

/** The store and its metadata (one store). */
export async function readStore(container: MedusaContainer) {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1 });
  return store as { id: string; metadata: Record<string, unknown> | null };
}

/** The address set on the panel, or null. */
export const ordersEmailOf = (metadata: Record<string, unknown> | null): string | null =>
  typeof metadata?.orders_email === "string" ? metadata.orders_email : null;
