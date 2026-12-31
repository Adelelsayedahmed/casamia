// The Owner changed an order's pieces with Medusa's own "Edit order" (feature 005, contracts/access.md).
// A piece added to it may be the workshop's to make, so its stages and due day are worked out again. One
// taken off leaves less to pay, so a payment asked for that is now more than that ends.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { underOrderLock } from "../lib/order-lock";
import { piecesChanged } from "../lib/order-progress";
import { type OrderRecord, readOrder } from "../lib/order-view";
import { settleOrder } from "../workflows/record-payment";

export default async function orderEdited({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string }>): Promise<void> {
  await underOrderLock(container, data.order_id, async () => {
    await settleOrder(container, data.order_id);
    await piecesChanged(container, (await readOrder(container, data.order_id)) as OrderRecord);
  });
}

export const config: SubscriberConfig = { event: "order-edit.confirmed" };
