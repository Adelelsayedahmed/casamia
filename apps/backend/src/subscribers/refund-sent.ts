// A refund is on its way to the customer (feature 004 phase 4, FR-022): Paymob made it, or the team
// recorded its bank transfer as sent. The customer gets "Refund" in the checkout's language, once for
// each refund (contracts/emails.md).
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendRefundSent } from "../lib/send-email";
import { REFUND_SENT } from "../workflows/refund";

export default async function refundSent({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; refund_id: string }>): Promise<void> {
  await sendRefundSent(container, data);
}

export const config: SubscriberConfig = { event: REFUND_SENT };
