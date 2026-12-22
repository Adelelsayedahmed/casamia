// Every 10 minutes, the emails that failed in the last 24 hours are sent again (FR-028, SC-005).
import type { MedusaContainer } from "@medusajs/framework/types";
import { resendFailedEmails } from "../lib/send-email";

export default async function resendFailedEmailsJob(container: MedusaContainer): Promise<void> {
  await resendFailedEmails(container);
}

export const config = { name: "resend-failed-emails", schedule: "*/10 * * * *" };
