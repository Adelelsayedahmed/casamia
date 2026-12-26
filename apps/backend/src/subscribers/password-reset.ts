// "Forgot password" on the back office's sign-in page (feature 005, contracts/emails.md "New
// password"): Medusa makes the link, the shop emails it.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { AuthWorkflowEvents } from "@medusajs/framework/utils";
import { type PasswordReset, sendNewPassword } from "../lib/send-staff-email";

export default async function passwordReset({
  event: { data },
  container,
}: SubscriberArgs<PasswordReset>): Promise<void> {
  await sendNewPassword(container, data);
}

export const config: SubscriberConfig = { event: AuthWorkflowEvents.PASSWORD_RESET };
