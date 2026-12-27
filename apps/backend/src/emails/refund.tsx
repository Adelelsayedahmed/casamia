// "Refund", to the customer in the checkout's language (feature 004 phase 4, contracts/emails.md,
// FR-022): sent once when the money is on its way back, by Paymob's word or the team's bank
// transfer: how much, how and when it went, how long it usually takes to show, and "View your
// order". Every word is in messages/*.json.
import type { OrderRefundLine } from "../lib/order-refunds";
import { customerText, dayMonth, type Locale, money } from "./format";
import { Button, Foot, Layout, rule, SERIF, small } from "./layout";
import { refundWayText } from "./way-text";

export interface RefundProps {
  locale: Locale;
  number: number;
  amount: number;
  way: OrderRefundLine["way"];
  /** What it goes back to, for one through Paymob; null for a bank transfer. */
  online: OrderRefundLine["online"];
  /** When it was sent. */
  sentOn: string;
  /** For pieces they returned (feature 005). */
  returned: boolean;
  /** The order's private page. */
  link: string;
}

export const refundSubject = ({ locale, number }: Pick<RefundProps, "locale" | "number">) =>
  customerText(locale)("refund.subject", { number });

const cell = { padding: "4px 0" };
const value = { ...cell, textAlign: "end" as const };

export function RefundEmail(props: RefundProps) {
  const { locale, number, way } = props;
  const t = customerText(locale);
  const amount = money(props.amount, locale);
  return (
    <Layout locale={locale} title={refundSubject(props)}>
      <h1 style={{ font: `300 38px/1.1 ${SERIF}`, margin: 0 }}>{t("refund.title")}</h1>
      <p>{t(props.returned ? "refund.leadReturned" : "refund.lead", { amount, number })}</p>
      <hr style={rule} />
      <table
        role="presentation"
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        style={{ fontSize: "14.5px" }}
      >
        <tbody>
          {[
            [t("refund.amount"), amount],
            [t("refund.how"), refundWayText(locale, props)],
            [t("refund.date"), dayMonth(props.sentOn, locale)],
          ].map(([label, shown]) => (
            <tr key={label}>
              <td style={cell}>{label}</td>
              <td style={value}>{shown}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={small}>{t(way === "paymob" ? "refund.whenPaymob" : "refund.whenTransfer")}</p>
      <Button locale={locale} href={props.link} label={t("common.view")} />
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}
