// The newsletter's welcome (contracts/emails.md "Welcome", FR-038): made in the page's language and
// given to Medusa's notification module, for a new address or one signed up again.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { NEWSLETTER_EVENT, type WelcomeEvent } from "../lib/newsletter";
import { sendWelcome } from "../lib/send-email";

export default async function newsletterSignedUp({
  event: { data },
  container,
}: SubscriberArgs<WelcomeEvent>): Promise<void> {
  await sendWelcome(container, data);
}

export const config: SubscriberConfig = { event: NEWSLETTER_EVENT };
