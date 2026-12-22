// When the team marks an order delivered, "Order delivered" goes to the customer in the checkout's
// language (contracts/emails.md, FR-027), once per delivery. The event carries the delivery's id.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendOrderDelivered } from "../lib/send-email";

export default async function deliveryCreated({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  await sendOrderDelivered(container, data.id);
}

export const config: SubscriberConfig = { event: "delivery.created" };
