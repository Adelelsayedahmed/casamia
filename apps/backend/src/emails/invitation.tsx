// "You're invited", to a person the Owner added to the back office (feature 005, contracts/emails.md
// "Invitation", FR-019, FR-020): who invited them, their role, the email they sign in with and the
// link, which works once and for 7 days. Every word is in messages/team.json.
import type { Role } from "../lib/access";
import { dayMonthYear, teamText as t } from "./format";
import { TeamLayout } from "./team-layout";

export interface InvitationProps {
  /** Who invited them, by name. */
  by: string;
  role: Role;
  email: string;
  /** The last day the link works. */
  until: string;
  /** The dashboard's page that takes a name and a password. */
  link: string;
}

export const invitationSubject = () => t("invitation.subject");

export function InvitationEmail({ by, role, email, until, link }: InvitationProps) {
  return (
    <TeamLayout
      title={invitationSubject()}
      heading={t("invitation.title")}
      rows={[
        [t("invitation.by"), by],
        [t("invitation.role"), t(`invitation.${role}`)],
        [t("invitation.email"), email],
        [t("invitation.until"), t("invitation.untilValue", { day: dayMonthYear(until, "en") })],
      ]}
      link={link}
      label={t("invitation.button")}
    >
      <p style={{ margin: "0 0 14px", color: "#3f3f46" }}>{t("invitation.ignore")}</p>
    </TeamLayout>
  );
}
