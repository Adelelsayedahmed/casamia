// Our changes to one order run one at a time (research R15, R16): asking to cancel, answering a
// request and "Mark delivered" each take the order's lock and check the order again under it, so
// two at once never make two requests or two deliveries. Medusa's own workflows lock on the
// order's id itself, so ours has a name of its own.
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";

/** How long a change waits for another on the same order, in seconds. */
const ORDER_WAIT = 30;

export function underOrderLock<T>(
  container: MedusaContainer,
  orderId: string,
  change: () => Promise<T>,
): Promise<T> {
  return container
    .resolve(Modules.LOCKING)
    .execute(`casamia-order:${orderId}`, change, { timeout: ORDER_WAIT });
}
