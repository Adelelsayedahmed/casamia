// Paymob's money on an order above what it costs (paid twice, or after it was cancelled, or a refund
// Paymob did not make after all; feature 004, FR-006, FR-012): the team gets "Money to refund" (contracts/emails.md).
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendOwedBack } from "../lib/send-email";
import { OWED_BACK } from "../workflows/pay-online/confirm";

export default async function paymentOwedBack({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; amount: number; transaction_id: number | string }>): Promise<void> {
  await sendOwedBack(container, data);
}

export const config: SubscriberConfig = { event: OWED_BACK };
