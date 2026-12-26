// The consultations' emails (feature 005, contracts/emails.md, FR-023): a booking from the site
// tells the team, and the visitor who left an email that it came; the team's confirming, moving or
// cancelling one tells its visitor.
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendConsultation, sendNewConsultation } from "../lib/send-consultation-email";
import { teamAddress } from "../lib/send-email";
import {
  CONSULTATION_BOOKED,
  CONSULTATION_CHANGED,
  type ConsultationChanged,
} from "../workflows/consultation";

export default async function consultation({
  event: { name, data },
  container,
}: SubscriberArgs<{ id: string } | ConsultationChanged>): Promise<void> {
  const { id } = data;
  if (name === CONSULTATION_BOOKED) {
    await sendNewConsultation(container, id, await teamAddress(container));
    await sendConsultation(container, { id, what: "received", about: id });
    return;
  }
  const { what, change_id } = data as ConsultationChanged;
  await sendConsultation(container, { id, what, about: change_id });
}

export const config: SubscriberConfig = { event: [CONSULTATION_BOOKED, CONSULTATION_CHANGED] };
