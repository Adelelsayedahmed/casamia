// "Cancellation request", to the team in English (contracts/emails.md, FR-022, D24, plain like
// "New order"): the number, the customer, the mobile, the reason in its own direction, the total,
// the checkout's language and the link to the order in the back office, where it is answered.
// Every word is in messages/team.json.
import { money, teamText as t } from "./format";
import { TeamLayout } from "./team-layout";

export interface NewCancelRequestProps {
  number: number;
  name: string;
  mobile: string;
  /** As the customer wrote it; null when none was given. */
  reason: string | null;
  total: number;
  locale: "en" | "ar";
  /** The order's page in the back office. */
  link: string;
}

export const newCancelRequestSubject = ({ number }: Pick<NewCancelRequestProps, "number">) =>
  t("newCancelRequest.subject", { number });

export function NewCancelRequestEmail(props: NewCancelRequestProps) {
  return (
    <TeamLayout
      title={newCancelRequestSubject(props)}
      heading={t("newCancelRequest.title", { number: props.number })}
      rows={[
        [t("newCancelRequest.customer"), props.name],
        [t("newCancelRequest.mobile"), props.mobile],
        [
          t("newCancelRequest.reason"),
          props.reason === null ? (
            t("newCancelRequest.noReason")
          ) : (
            <span dir="auto">{props.reason}</span>
          ),
        ],
        [
          t("newCancelRequest.total"),
          t("newCancelRequest.totalValue", { total: money(props.total, "en") }),
        ],
        [t("newCancelRequest.language"), t(`newOrder.${props.locale}`)],
      ]}
      link={props.link}
      label={t("newCancelRequest.open")}
    >
      <p style={{ margin: "0 0 14px", color: "#3f3f46" }}>{t("newCancelRequest.note")}</p>
    </TeamLayout>
  );
}
