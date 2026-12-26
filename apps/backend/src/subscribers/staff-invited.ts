// A person invited to the back office, or invited again (feature 005, contracts/emails.md
// "Invitation"): Medusa makes the invitation, the shop emails it.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { InviteWorkflowEvents } from "@medusajs/framework/utils";
import { sendInvitation } from "../lib/send-staff-email";

export default async function staffInvited({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  await sendInvitation(container, data.id);
}

export const config: SubscriberConfig = {
  event: [InviteWorkflowEvents.CREATED, InviteWorkflowEvents.RESENT],
};
