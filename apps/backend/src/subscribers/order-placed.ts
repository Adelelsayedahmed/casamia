// When an order is placed, its emails go out (contracts/emails.md, FR-027): "Order placed" to the
// customer in the checkout's language, "New order" to the team. A failed email never touches the
// order (research R9); the retry job sends it again.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendOrderPlaced } from "../lib/send-email";

export default async function orderPlaced({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  await sendOrderPlaced(container, data.id);
}

export const config: SubscriberConfig = { event: "order.placed" };
