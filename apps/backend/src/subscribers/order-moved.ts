// When an order goes on to its next stage, the customer gets "In production" or "Ready" in the
// checkout's language (feature 005, contracts/emails.md, FR-012), once each whatever the moves after.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import type { Stage } from "../lib/order-stages";
import { sendOrderMoved } from "../lib/send-email";
import { ORDER_MOVED } from "../workflows/move-order";

export default async function orderMoved({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; stage: Stage }>): Promise<void> {
  await sendOrderMoved(container, data);
}

export const config: SubscriberConfig = { event: ORDER_MOVED };
