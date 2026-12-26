// "A new password", to a person of the back office who pressed "Forgot password" (feature 005,
// contracts/emails.md "New password", FR-020): the link, which works once and for 15 minutes, and
// that nothing changes if they didn't ask. Every word is in messages/team.json.
import { teamText as t } from "./format";
import { TeamLayout } from "./team-layout";

export interface NewPasswordProps {
  email: string;
  /** The dashboard's page that takes the new password. */
  link: string;
}

export const newPasswordSubject = () => t("newPassword.subject");

export function NewPasswordEmail({ email, link }: NewPasswordProps) {
  return (
    <TeamLayout
      title={newPasswordSubject()}
      heading={t("newPassword.title")}
      rows={[
        [t("newPassword.email"), email],
        [t("newPassword.until"), t("newPassword.untilValue")],
      ]}
      link={link}
      label={t("newPassword.button")}
    >
      <p style={{ margin: "0 0 14px", color: "#3f3f46" }}>{t("newPassword.ignore")}</p>
    </TeamLayout>
  );
}
