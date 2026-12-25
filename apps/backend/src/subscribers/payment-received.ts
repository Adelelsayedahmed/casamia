// A payment the team recorded on the "Casamia order" panel (feature 004, FR-013, FR-022): the
// customer gets "Payment received" in the checkout's language, once for each payment
// (contracts/emails.md). The cash collected while marking delivered sends none.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendPaymentReceived } from "../lib/send-email";
import { PAYMENT_RECEIVED } from "../workflows/record-payment";

export default async function paymentReceived({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; collection_id: string }>): Promise<void> {
  await sendPaymentReceived(container, data);
}

export const config: SubscriberConfig = { event: PAYMENT_RECEIVED };
