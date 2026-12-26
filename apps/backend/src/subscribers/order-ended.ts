// An order delivered or cancelled, by the panel or by Medusa's own buttons, is no longer open (feature
// 005, data-model.md D37): it leaves the workshop's list and the Deliveries page. One from before the
// feature, never moved, has no row to close.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { progressService } from "../lib/order-progress";

export default async function orderEnded({
  event: { name, data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  let orderId = data.id;
  if (name === "delivery.created") {
    const { data: deliveries } = await query.graph({
      entity: "fulfillment",
      fields: ["order.id"],
      filters: { id: data.id },
    });
    // A delivery is linked to its order when it is made.
    orderId = (deliveries as unknown as [{ order: { id: string } }])[0].order.id;
  }
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["order_progress.id"],
    filters: { id: orderId },
  });
  const row = (orders as { order_progress?: { id: string } | null }[])[0]?.order_progress;
  if (!row) return;
  await progressService(container).updateOrderProgresses({ id: row.id, open: false });
}

export const config: SubscriberConfig = { event: ["delivery.created", "order.canceled"] };
