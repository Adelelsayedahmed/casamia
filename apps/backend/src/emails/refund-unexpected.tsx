// "Refund the shop was not waiting for", to the team in English (contracts/emails.md, FR-012, plain
// like "Money to refund"): Paymob made a refund that was given up on, or that nobody asked for here.
// The money may have gone back twice, so the team is told what to check, with the link to the order.
// Every word is in messages/team.json.
import { money, teamText as t } from "./format";
import { TeamLayout } from "./team-layout";

export interface RefundUnexpectedProps {
  number: number;
  name: string;
  amount: number;
  /** Paymob's own number for the refund, to find it in Paymob's dashboard. */
  paymobRefundId: string;
  /** The order's page in the back office. */
  link: string;
}

export const refundUnexpectedSubject = ({ number }: Pick<RefundUnexpectedProps, "number">) =>
  t("refundUnexpected.subject", { number });

export function RefundUnexpectedEmail(props: RefundUnexpectedProps) {
  return (
    <TeamLayout
      title={refundUnexpectedSubject(props)}
      heading={refundUnexpectedSubject(props)}
      rows={[
        [t("refundUnexpected.reference"), props.paymobRefundId],
        [t("refundUnexpected.amount"), <strong key="amount">{money(props.amount, "en")}</strong>],
      ]}
      link={props.link}
      label={t("refundUnexpected.open")}
    >
      <p style={{ margin: "0 0 14px", color: "#3f3f46" }}>
        {t("refundUnexpected.lead", { name: props.name, amount: money(props.amount, "en") })}
      </p>
      <p style={{ margin: "0 0 14px", color: "#3f3f46" }}>{t("refundUnexpected.note")}</p>
    </TeamLayout>
  );
}
