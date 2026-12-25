// A payment the team recorded on the "Casamia order" panel, or one they asked for and the customer
// paid online (feature 004, FR-013, FR-022, FR-023): the customer gets "Payment received" in the
// checkout's language, once for each payment, and the team hears of one paid online
// (contracts/emails.md). The cash collected while marking delivered sends none.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendPaymentReceived } from "../lib/send-email";
import { PAYMENT_RECEIVED } from "../workflows/record-payment";

export default async function paymentReceived({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; payment_id: string }>): Promise<void> {
  await sendPaymentReceived(container, data);
}

export const config: SubscriberConfig = { event: PAYMENT_RECEIVED };
