// The shop asks Paymob itself about a held bag's attempt or a requested payment's (feature 004, research R7): the return
// page after 20 seconds, the job after 2 minutes, and letting go of a payment. Paymob's answer comes
// over TLS to the shop's own authenticated request, so its transactions are handled as its notices
// (constitution II, 2.1.0). Paymob unreachable: `PaymobUnavailable`, and nothing changes.
import type { MedusaContainer } from "@medusajs/framework/types";
import { holdOf } from "../../lib/payment-hold";
import { paymobNow } from "../../lib/paymob-now";
import { type Attempt, attemptOf } from "../../modules/paymob/attempt";
import { outcomeOf } from "../../modules/paymob/transaction";
import { handleTransaction } from "./handle";
import { paymobSessions, readHoldCart } from "./hold";

/**
 * Asks Paymob about an attempt and handles what it answers. The refunds made on it are left to the
 * job, which asks about each refund on its way (workflows/refund/paymob.ts).
 */
export async function askAbout(container: MedusaContainer, attempt: Attempt): Promise<void> {
  const paymob = paymobNow();
  if (paymob === null) return;
  for (const transaction of await paymob.client.inquire(attempt.intention_order_id)) {
    if (outcomeOf(transaction) !== "refund") await handleTransaction(container, transaction);
  }
}

/** Asks Paymob about the bag's held attempt and handles what it answers. */
export async function askAboutHold(container: MedusaContainer, cartId: string): Promise<void> {
  const cart = await readHoldCart(container, cartId);
  const hold = holdOf(cart?.metadata);
  if (cart === null || hold === null) return;
  // A held bag can't change, so its attempt's session is on it, with the attempt (D29, D33).
  const session = paymobSessions(cart).find((s) => s.id === hold.session_id);
  await askAbout(container, attemptOf(session?.data) as Attempt);
}
