// When the team sets an order's delivery day, or changes the day or its hours, the customer gets
// "Delivery day" in the checkout's language (feature 005, contracts/emails.md, FR-012).
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendDeliveryDay } from "../lib/send-email";
import { DELIVERY_PLANNED, type DeliveryPlanned } from "../workflows/plan-delivery";

export default async function deliveryPlanned({
  event: { data },
  container,
}: SubscriberArgs<DeliveryPlanned>): Promise<void> {
  await sendDeliveryDay(container, data);
}

export const config: SubscriberConfig = { event: DELIVERY_PLANNED };
