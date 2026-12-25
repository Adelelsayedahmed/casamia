// Paymob made a refund the order was not waiting for: one the shop had given up on, or one made in
// Paymob's own dashboard (feature 004 phase 4, contracts/paymob.md). The team gets "Check a refund",
// once for each (contracts/emails.md).
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendRefundUnexpected } from "../lib/send-email";
import { REFUND_UNEXPECTED } from "../workflows/refund";

export default async function refundUnexpected({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; refund_id: string }>): Promise<void> {
  await sendRefundUnexpected(container, data);
}

export const config: SubscriberConfig = { event: REFUND_UNEXPECTED };
