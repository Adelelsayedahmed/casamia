// When an order is cancelled, by "Accept and cancel" or Medusa's own "Cancel order", "Order
// cancelled" goes to the customer in the checkout's language (contracts/emails.md, FR-023, FR-027),
// saying "as you asked" when it answered their request.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendOrderCancelled } from "../lib/send-email";

export default async function orderCanceled({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  await sendOrderCancelled(container, data.id);
}

export const config: SubscriberConfig = { event: "order.canceled" };
