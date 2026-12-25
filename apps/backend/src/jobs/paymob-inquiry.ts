// Every 5 minutes, the shop asks Paymob about each bag held for more than 2 minutes (feature 004,
// research R7): a payment whose notice was lost places its order, and a hold past its end with
// nothing paid is ended, its pieces and code use given back. Paymob unreachable: the hold waits for
// the next run.
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { holdOf, startedAt, stillOpen } from "../lib/payment-hold";
import { PaymobUnavailable } from "../modules/paymob/client";
import { BAG_WAIT } from "../api/store/carts/[id]/answer-bag";
import { askAboutHold } from "../workflows/pay-online/ask";
import { endHold, readHoldCart } from "../workflows/pay-online/hold";
import { PAYMOB } from "../workflows/seed/ensure-region";

const ASK_AFTER_MS = 2 * 60_000;

/** The bags with a Paymob attempt still open. */
async function heldBags(container: MedusaContainer): Promise<string[]> {
  const sessions = (
    await container
      .resolve(Modules.PAYMENT)
      .listPaymentSessions(
        { provider_id: PAYMOB },
        { select: ["payment_collection_id", "status"], take: null },
      )
  ).filter((session) => session.status === "pending");
  if (sessions.length === 0) return [];
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "payment_collection",
    fields: ["cart.id"],
    filters: { id: [...new Set(sessions.map((s) => s.payment_collection_id))] },
  });
  // Every Paymob attempt is made for a bag (D29).
  return (data as { cart: { id: string } }[]).map((c) => c.cart.id);
}

export async function askAboutHolds(container: MedusaContainer): Promise<void> {
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER);
  for (const cartId of await heldBags(container)) {
    const hold = holdOf((await readHoldCart(container, cartId))?.metadata);
    if (hold === null || Date.now() - startedAt(hold) < ASK_AFTER_MS) continue;
    try {
      await askAboutHold(container, cartId);
    } catch (error) {
      if (!(error instanceof PaymobUnavailable)) throw error;
      logger.warn(`paymob_inquiry_unavailable bag ${cartId}: asked again next run`);
      continue;
    }
    await container.resolve(Modules.LOCKING).execute(
      cartId,
      async () => {
        const cart = await readHoldCart(container, cartId);
        const left = holdOf(cart?.metadata);
        if (cart !== null && left !== null && !stillOpen(left)) {
          await endHold(container, cart, { cancel: true });
        }
      },
      { timeout: BAG_WAIT },
    );
  }
}

export default async function paymobInquiryJob(container: MedusaContainer): Promise<void> {
  await askAboutHolds(container);
}

export const config = { name: "paymob-inquiry", schedule: "*/5 * * * *" };
