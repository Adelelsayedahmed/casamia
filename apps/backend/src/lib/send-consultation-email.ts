// The emails about a consultation (feature 005, contracts/emails.md, FR-023): to the team for each
// booking from the site, and to a visitor who left an email, in the language they booked in, when the
// request came and when it is confirmed, changed or cancelled. Each is sent once; one that failed is
// sent again for a day (jobs/resend-failed-emails.ts).
import { formatMobile } from "@casamia/phone";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ConsultationEmail, consultationSubject } from "../emails/consultation";
import { loadTexts } from "../emails/format";
import { NewConsultationEmail, newConsultationSubject } from "../emails/new-consultation";
import {
  CONSULTATION_BOOKED,
  CONSULTATION_CHANGED,
  consultationService,
  type Told,
} from "../workflows/consultation";
import { teamChanges } from "../workflows/team-change";
import { addressesOf } from "./addresses";
import type { ConsultationRecord } from "./consultations";
import { egyptDay } from "./egypt-days";
import { sendOnce } from "./send-once";
import { shopWhatsApp } from "./site-content";

export const CONSULTATION_TEMPLATES = [
  "consultation-new",
  "consultation-received",
  "consultation-confirmed",
  "consultation-moved",
  "consultation-cancelled",
] as const;
type Template = (typeof CONSULTATION_TEMPLATES)[number];

const read = async (container: MedusaContainer, id: string) =>
  // Only erasing a person deletes a booking. Then nobody is left to write to, and this throws.
  (await consultationService(container).retrieveConsultation(id)) as ConsultationRecord;

/** Everything in the booking, to the team at `to`. */
export async function sendNewConsultation(
  container: MedusaContainer,
  id: string,
  to: string,
): Promise<boolean> {
  const booking = await read(container, id);
  await loadTexts();
  const props = {
    ...booking,
    mobile: formatMobile(booking.mobile),
    link: `${addressesOf(container).backend}/app/consultations?open=${id}`,
  };
  return sendOnce(container, {
    to,
    template: "consultation-new",
    event: CONSULTATION_BOOKED,
    key: `consultation-new:${id}`,
    data: { consultation_id: id },
    subject: newConsultationSubject(props),
    element: NewConsultationEmail(props),
  });
}

/**
 * Where the booking stands now, to its visitor; nothing for one who left no email. `about` is what
 * it is sent once for: the booking itself, or the team's change.
 */
export async function sendConsultation(
  container: MedusaContainer,
  { id, what, about }: { id: string; what: "received" | Told; about: string },
): Promise<boolean> {
  const booking = await read(container, id);
  if (booking.email === null) return false;
  await loadTexts();
  const props = {
    ...booking,
    what,
    shop: `${addressesOf(container).shop}/${booking.locale}`,
    whatsApp: await shopWhatsApp(container),
  };
  return sendOnce(container, {
    to: booking.email,
    template: `consultation-${what}`,
    event: what === "received" ? CONSULTATION_BOOKED : CONSULTATION_CHANGED,
    key: `consultation-${what}:${about}`,
    data: { consultation_id: id, about },
    subject: consultationSubject(props),
    element: ConsultationEmail(props),
  });
}

/** Where the booking stands for what an email says to be so still. */
const STILL_SO = {
  received: "waiting",
  confirmed: "confirmed",
  moved: "confirmed",
  cancelled: "cancelled",
} as const;

export const isConsultationTemplate = (template: string): template is Template =>
  (CONSULTATION_TEMPLATES as readonly string[]).includes(template);

/** The team's changes that a visitor is told of: "added" is one added as confirmed. */
const TOLD = ["added", "confirmed", "moved", "cancelled"];

/** Whether this is the last change of the booking that its visitor is told of. */
async function isNewest(container: MedusaContainer, id: string, change: string): Promise<boolean> {
  const [last] = await teamChanges(container).listTeamChanges(
    { what: "consultation", about: id, action: TOLD },
    { order: { created_at: "DESC" }, take: 1 },
  );
  return last?.id === change;
}

/**
 * Sends one that failed again, unless it is too late: the booking has moved on since, its day has
 * passed, or a newer change has an email of its own, which says all of it.
 */
export async function resendConsultationEmail(
  container: MedusaContainer,
  { template, to, data }: { template: Template; to: string; data: unknown },
): Promise<boolean> {
  const { consultation_id: id, about } = data as { consultation_id: string; about: string };
  if (template === "consultation-new") return sendNewConsultation(container, id, to);
  const what = template.slice("consultation-".length) as keyof typeof STILL_SO;
  const { status, day } = await read(container, id);
  if (status !== STILL_SO[what] || day < egyptDay(new Date())) return false;
  if (what !== "received" && !(await isNewest(container, id, about))) return false;
  return sendConsultation(container, { id, what, about });
}
