// "Payment received", to the customer in the checkout's language (feature 004, contracts/emails.md,
// FR-022, Adel's pick A, 25 Dec 2026): sent when the team records a payment, or the customer paid
// one the team asked for, with how it was paid,
// its day, what is paid so far and what is still to pay ("Paid in full" once nothing is), and "View
// your order". Not sent for the cash collected while marking delivered: "Order delivered" says it
// is paid instead (research R12). Every word is in messages/*.json.
import type { OrderPaymentLine } from "../lib/order-payments";
import { customerText, dayMonth, firstName, type Locale, money } from "./format";
import { Button, Foot, Layout, rule, SERIF } from "./layout";
import { wayText } from "./way-text";

export interface PaymentReceivedProps {
  locale: Locale;
  number: number;
  name: string;
  /** The payment that came in. */
  way: OrderPaymentLine["way"];
  online: OrderPaymentLine["online"];
  amount: number;
  /** When it was paid: a day, YYYY-MM-DD, or a moment. */
  paidOn: string;
  /** Paid so far, this payment included (contracts/money.md `net`). */
  paid: number;
  stillToPay: number;
  /** A payment on an order cancelled meanwhile: the money comes back, so nothing says "in full". */
  cancelled: boolean;
  /** The order's private page. */
  link: string;
}

export const paymentReceivedSubject = ({
  locale,
  number,
}: Pick<PaymentReceivedProps, "locale" | "number">) =>
  customerText(locale)("paymentReceived.subject", { number });

const cell = { padding: "4px 0" };
const value = { ...cell, textAlign: "end" as const, whiteSpace: "nowrap" as const };

export function PaymentReceivedEmail(props: PaymentReceivedProps) {
  const { locale, number, link } = props;
  const t = customerText(locale);
  const m = (amount: number) => money(amount, locale);
  const row = (label: string, shown: string, strong = false) => (
    <tr style={strong ? { fontWeight: 600 } : undefined}>
      <td style={cell}>{label}</td>
      <td style={value}>{shown}</td>
    </tr>
  );
  return (
    <Layout locale={locale} title={paymentReceivedSubject(props)}>
      <h1 style={{ font: `300 38px/1.1 ${SERIF}`, margin: 0 }}>
        {t("paymentReceived.hello", { name: firstName(props.name) })}
      </h1>
      <p>{t("paymentReceived.lead", { amount: m(props.amount), number })}</p>
      <hr style={rule} />
      <table
        role="presentation"
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        style={{ fontSize: "14.5px" }}
      >
        <tbody>
          {row(t("paymentReceived.how"), wayText(locale, props))}
          {row(t("paymentReceived.date"), dayMonth(props.paidOn, locale))}
          {props.stillToPay === 0 && !props.cancelled ? (
            <tr style={{ fontWeight: 600 }}>
              <td style={cell} colSpan={2}>
                {t("paymentReceived.full", { amount: m(props.paid) })}
              </td>
            </tr>
          ) : (
            <>
              {row(t("paymentReceived.soFar"), m(props.paid))}
              {!props.cancelled && row(t("paymentReceived.left"), m(props.stillToPay), true)}
            </>
          )}
        </tbody>
      </table>
      <Button locale={locale} href={link} label={t("common.view")} />
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}
