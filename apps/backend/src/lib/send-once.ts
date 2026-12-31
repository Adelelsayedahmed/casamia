// Emails that carry a link of their own, not about an order (contracts/emails.md): a sign-in link,
// the newsletter's welcome, and the team's invitations and new passwords (feature 005). Given to
// Medusa's notification module with an idempotency key, so a repeated event sends once. Their links
// are never written to the log.
import { render } from "@react-email/render";
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import type { ReactElement } from "react";
import { throwUnlessKept } from "./email-kept";

export interface EmailWithLink {
  to: string;
  template: string;
  /** The event that sends it. */
  event: string;
  /** The same each time this email is sent; made from a key's hash, never the key. */
  key: string;
  subject: string;
  element: ReactElement;
  /** What the retry job needs to make it again; nothing for one that is not sent again. */
  data?: Record<string, unknown>;
}

/** Sends it once; a failure is logged and answered, or thrown when nothing of it was kept. */
export async function sendOnce(container: MedusaContainer, email: EmailWithLink): Promise<boolean> {
  try {
    await container.resolve(Modules.NOTIFICATION).createNotifications({
      to: email.to,
      channel: "email",
      template: email.template,
      trigger_type: email.event,
      data: email.data ?? {},
      idempotency_key: email.key,
      content: {
        subject: email.subject,
        html: await render(email.element),
        text: await render(email.element, { plainText: true }),
      },
    });
    return true;
  } catch (error) {
    container
      .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
      .warn(`[emails] ${email.template} not sent: ${(error as Error).message}`);
    await throwUnlessKept(container, email.key, error);
    return false;
  }
}
