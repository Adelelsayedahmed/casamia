// "Requested payment paid", to the team in English (feature 004, contracts/emails.md, FR-023, Adel's
// pick A, 25 Dec 2026): who paid the payment asked for, how much and how, the order's total, what is
// paid and what is still to pay, and the link to the order. Every word is in messages/team.json and
// the ways' in en.json.
import type { OrderPaymentLine } from "../lib/order-payments";
import { money, teamText as t } from "./format";
import { TeamLayout } from "./team-layout";
import { onlineWayText } from "./way-text";

export interface RequestedPaymentPaidProps {
  number: number;
  name: string;
  amount: number;
  online: NonNullable<OrderPaymentLine["online"]>;
  total: number;
  /** Paid on the order so far, this payment included. */
  paid: number;
  stillToPay: number;
  /** The order's page in the back office. */
  link: string;
}

export const requestedPaymentPaidSubject = ({
  number,
}: Pick<RequestedPaymentPaidProps, "number">) =>
  t("requestedPaymentPaid.subject", { number: String(number) });

export function RequestedPaymentPaidEmail(props: RequestedPaymentPaidProps) {
  return (
    <TeamLayout
      title={requestedPaymentPaidSubject(props)}
      heading={requestedPaymentPaidSubject(props)}
      rows={[
        [t("requestedPaymentPaid.total"), money(props.total, "en")],
        [t("requestedPaymentPaid.paid"), money(props.paid, "en")],
        [
          t("requestedPaymentPaid.left"),
          <strong key="left">{money(props.stillToPay, "en")}</strong>,
        ],
      ]}
      link={props.link}
      label={t("requestedPaymentPaid.open")}
    >
      <p style={{ margin: "0 0 14px", color: "#3f3f46" }}>
        {t("requestedPaymentPaid.lead", {
          name: props.name,
          amount: money(props.amount, "en"),
          way: onlineWayText("en", props.online),
        })}
      </p>
    </TeamLayout>
  );
}
