// A sign-in link's email (contracts/emails.md "Sign-in link", research R10): made in the page's
// language and given to Medusa's notification module. A link that cannot be sent is not sent again
// later: it works only 30 minutes, and the customer can ask for a new one.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendSignInLink, type SignInLinkEvent } from "../lib/send-email";
import { SIGN_IN_LINK_EVENT } from "../lib/sign-in-links";

export default async function signInLink({
  event: { data },
  container,
}: SubscriberArgs<SignInLinkEvent>): Promise<void> {
  await sendSignInLink(container, data);
}

export const config: SubscriberConfig = { event: SIGN_IN_LINK_EVENT };
