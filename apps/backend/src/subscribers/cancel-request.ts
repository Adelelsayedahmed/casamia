// A request to cancel an order (contracts/emails.md, FR-022, FR-023): asked, the customer is told
// it came and the team gets it with its reason; declined, the customer is told the order goes on.
// Accepting cancels the order, whose own event sends "Order cancelled" (order-canceled.ts).
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendCancelDeclined, sendCancelRequested } from "../lib/send-email";
import { CANCEL_REQUEST_CREATED, CANCEL_REQUEST_DECLINED } from "../workflows/cancel-request";

export default async function cancelRequest({
  event: { name, data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  if (name === CANCEL_REQUEST_CREATED) await sendCancelRequested(container, data.id);
  else await sendCancelDeclined(container, data.id);
}

export const config: SubscriberConfig = {
  event: [CANCEL_REQUEST_CREATED, CANCEL_REQUEST_DECLINED],
};
