// The Owner changed an order's pieces with Medusa's own "Edit order" (feature 005, contracts/access.md):
// a piece added to it may be the workshop's to make, so its stages and due day are worked out again.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { underOrderLock } from "../lib/order-lock";
import { piecesChanged } from "../lib/order-progress";
import { type OrderRecord, readOrder } from "../lib/order-view";

export default async function orderEdited({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string }>): Promise<void> {
  await underOrderLock(container, data.order_id, async () => {
    await piecesChanged(container, (await readOrder(container, data.order_id)) as OrderRecord);
  });
}

export const config: SubscriberConfig = { event: "order-edit.confirmed" };
