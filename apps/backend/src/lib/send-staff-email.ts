// The two emails a person of the back office gets about their own account (feature 005,
// contracts/emails.md "Invitation" and "New password", research R3). Their links open Medusa's
// dashboard, which takes the name and the password.
import type { MedusaContainer } from "@medusajs/framework/types";
import { AuthWorkflowEvents, InviteWorkflowEvents, Modules } from "@medusajs/framework/utils";
import { loadTexts } from "../emails/format";
import { InvitationEmail, invitationSubject } from "../emails/invitation";
import { NewPasswordEmail, newPasswordSubject } from "../emails/new-password";
import { teamChanges } from "../workflows/team-change";
import { addressesOf } from "./addresses";
import { allows, PASSWORD_LINKS, record } from "./limits";
import { keyHash } from "./order-key";
import { sendOnce } from "./send-once";
import { staffEmail, staffService } from "./staff";
import { namesOf } from "./who";

/** The invitation's template; one that failed is sent again (jobs/resend-failed-emails.ts). */
export const INVITATION = "invitation";

/** The dashboard's page for a link's token. */
const pageOf = (container: MedusaContainer, page: "invite" | "reset-password", token: string) =>
  `${addressesOf(container).backend}/app/${page}?token=${encodeURIComponent(token)}`;

/** A new link each time they are invited, so each is sent once. */
const inviteKey = (token: string) => `invite:${keyHash(token)}`;

/**
 * The invitation as it is now; nothing for one accepted, or ended, meanwhile. Sent again after it
 * failed (`failed`, that email's key), nothing for one replaced by a newer link either.
 */
export async function sendInvitation(
  container: MedusaContainer,
  id: string,
  failed?: string,
): Promise<boolean> {
  const [invite] = await container.resolve(Modules.USER).listInvites({ id });
  if (invite === undefined) return false;
  const key = inviteKey(invite.token);
  if (failed !== undefined && failed !== key) return false;
  const [person] = await staffService(container).listStaffMembers({ email: invite.email });
  // Invitations are made only with their person (src/workflows/staff).
  const { id: about, role } = person as { id: string; role: "owner" | "sales" | "workshop" };
  const [invited] = await teamChanges(container).listTeamChanges(
    { what: "staff", about, action: ["added", "invited_again", "switched_on"] },
    { order: { created_at: "DESC" }, take: 1 },
  );
  const by = invited?.by as string;
  await loadTexts();
  return sendOnce(container, {
    to: invite.email,
    template: INVITATION,
    event: InviteWorkflowEvents.CREATED,
    key,
    data: { invite_id: id },
    subject: invitationSubject(),
    element: InvitationEmail({
      by: (await namesOf(container, [by]))(by),
      role,
      email: invite.email,
      until: new Date(invite.expires_at).toISOString(),
      link: pageOf(container, "invite", invite.token),
    }),
  });
}

/** What Medusa says when "Forgot password" was pressed for an address that can sign in. */
export interface PasswordReset {
  entity_id: string;
  actor_type: string;
  token: string;
}

/**
 * The link for a new password, to someone on the team and not switched off; before anyone is on
 * the list, to the shop's first account. Anyone can ask Medusa for one, for any address, so others
 * get nothing, and one address at most 5 an hour. Not sent again when it fails: it works for 15
 * minutes only, and the person can ask for another.
 */
export async function sendNewPassword(
  container: MedusaContainer,
  { entity_id, actor_type, token }: PasswordReset,
): Promise<boolean> {
  if (actor_type !== "user") return false;
  const email = staffEmail(entity_id);
  const [person] = await staffService(container).listStaffMembers({ email });
  const [user] = await container.resolve(Modules.USER).listUsers({ email: entity_id });
  const theirs = person === undefined ? user !== undefined : person.status !== "off";
  const cache = container.resolve(Modules.CACHE);
  if (!theirs || !(await allows(cache, PASSWORD_LINKS, email))) return false;
  await record(cache, PASSWORD_LINKS, email);
  await loadTexts();
  return sendOnce(container, {
    to: entity_id,
    template: "new-password",
    event: AuthWorkflowEvents.PASSWORD_RESET,
    key: `password:${keyHash(token)}`,
    subject: newPasswordSubject(),
    element: NewPasswordEmail({
      email: entity_id,
      link: pageOf(container, "reset-password", token),
    }),
  });
}
