// The team asked for a payment (feature 004, FR-008, FR-022): the customer gets "Payment requested"
// with the link to pay, in the checkout's language, once for each request (contracts/emails.md).
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendPaymentRequested } from "../lib/send-email";
import { PAYMENT_REQUEST_CREATED } from "../workflows/request-payment";

export default async function paymentRequestCreated({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; request_id: string }>): Promise<void> {
  await sendPaymentRequested(container, data);
}

export const config: SubscriberConfig = { event: PAYMENT_REQUEST_CREATED };
