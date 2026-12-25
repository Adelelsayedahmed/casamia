// "Money to refund", to the team in English (contracts/emails.md, FR-006, FR-012, plain like
// "New order"): an order paid more than it costs (paid twice, or paid after it was cancelled), how
// much and why, its total, what was paid and what to refund, and the link to the order in the back
// office. Every word is in messages/team.json.
import { money, teamText as t } from "./format";
import { TeamLayout } from "./team-layout";

/**
 * Why more was paid: two online payments, one online after another way, or after cancelling; or a
 * refund Paymob did not make after all (phase 4).
 */
export type OwedBackWhy = "twice_online" | "paid_already" | "cancelled" | "refund_failed";

export interface MoneyToRefundProps {
  number: number;
  name: string;
  why: OwedBackWhy;
  /** What the order costs now. */
  total: number;
  /** What was paid on it, less refunds. */
  paid: number;
  /** What is owed back (contracts/money.md). */
  owedBack: number;
  /** The order's page in the back office. */
  link: string;
}

export const moneyToRefundSubject = ({ number }: Pick<MoneyToRefundProps, "number">) =>
  t("moneyToRefund.subject", { number });

export function MoneyToRefundEmail(props: MoneyToRefundProps) {
  return (
    <TeamLayout
      title={moneyToRefundSubject(props)}
      heading={t("moneyToRefund.title", { number: props.number })}
      rows={[
        [t("moneyToRefund.total"), money(props.total, "en")],
        [t("moneyToRefund.paid"), money(props.paid, "en")],
        [t("moneyToRefund.toRefund"), <strong key="owed">{money(props.owedBack, "en")}</strong>],
      ]}
      link={props.link}
      label={t("moneyToRefund.open")}
    >
      <p style={{ margin: "0 0 14px", color: "#3f3f46" }}>
        {t("moneyToRefund.lead", {
          number: props.number,
          name: props.name,
          amount: money(props.owedBack, "en"),
          why: t(`moneyToRefund.why_${props.why}`),
        })}
      </p>
      <p style={{ margin: "0 0 14px", color: "#3f3f46" }}>
        {t(props.why === "refund_failed" ? "moneyToRefund.noteFailed" : "moneyToRefund.note")}
      </p>
    </TeamLayout>
  );
}
