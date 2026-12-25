import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";

/**
 * Takes a payment session away when the step that made it is undone. Medusa may have taken it
 * away already: when the same run made the bag's payment collection, undoing that removes the
 * collection with its sessions, and deleting a session that is gone fails.
 */
export async function removeSessionIfThere(container: MedusaContainer, id: string): Promise<void> {
  const payments = container.resolve(Modules.PAYMENT);
  const [there] = await payments.listPaymentSessions({ id }, { select: ["id"] });
  if (there !== undefined) await payments.deletePaymentSession(id);
}
