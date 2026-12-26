// A return (feature 005, contracts/emails.md, FR-037, FR-040): asked for, the team is told; answered, its
// customer is; its pieces back with something to refund, the team is told by when.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendAboutReturn } from "../lib/send-email";
import { RETURN_ANSWERED, RETURN_ASKED, RETURN_RECEIVED } from "../workflows/return-request";

export default async function returnRequest({
  event: { name, data },
  container,
}: SubscriberArgs<{ id: string; order_id: string }>): Promise<void> {
  await sendAboutReturn(container, data, name);
}

export const config: SubscriberConfig = { event: [RETURN_ASKED, RETURN_ANSWERED, RETURN_RECEIVED] };
