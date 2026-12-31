// "Order cancelled", to the customer in the checkout's language (contracts/emails.md, FR-023,
// FR-027, Adel's pick A, 22 Dec 2026): that the order is cancelled and there is nothing to pay,
// "as you asked" when it followed the customer's request, and "View your order". With money paid on
// it (feature 004 phase 4, FR-017), what was paid, what Casamia keeps and what comes back, and how,
// in place of "nothing to pay". Every word is in messages/*.json.
import type { OrderView } from "../lib/order-view";
import { customerText, type Locale, money } from "./format";
import { Button, Foot, Layout, rule, SERIF, small } from "./layout";
import { Linked } from "./linked";
import { refundWayText } from "./way-text";

export interface OrderCancelledProps {
  locale: Locale;
  order: OrderView;
  /** The order's private page. */
  link: string;
  /** It followed the customer's own request. */
  asked: boolean;
}

export const orderCancelledSubject = ({
  locale,
  order,
}: Pick<OrderCancelledProps, "locale" | "order">) =>
  customerText(locale)("orderCancelled.subject", { number: order.number });

const cell = { padding: "4px 0", verticalAlign: "top" as const };
const value = { ...cell, textAlign: "end" as const, whiteSpace: "nowrap" as const };

/** What was paid, what is kept, and each refund with how it goes back and how long it takes. */
function MoneyBack({ locale, order }: Pick<OrderCancelledProps, "locale" | "order">) {
  const t = customerText(locale);
  const { paid, kept, refunds } = order.payment;
  const row = (key: string, label: string, amount: number, under?: string) => (
    <tr key={key}>
      <td style={cell}>
        {label}
        {under !== undefined && <div style={small}>{under}</div>}
      </td>
      <td style={value}>{money(amount, locale)}</td>
    </tr>
  );
  const by = (way: string) => refunds.some((refund) => refund.way === way);
  return (
    <>
      <hr style={rule} />
      <table
        role="presentation"
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        style={{ fontSize: "14.5px" }}
      >
        <tbody>
          {row("paid", t("orderCancelled.paid"), paid)}
          {kept !== null && kept > 0 && row("kept", t("orderCancelled.kept"), kept)}
          {refunds.map((refund, at) =>
            row(String(at), t("orderCancelled.back"), refund.amount, refundWayText(locale, refund)),
          )}
        </tbody>
      </table>
      {by("paymob") && <p style={small}>{t("orderCancelled.whenPaymob")}</p>}
      {by("bank_transfer") && <p style={small}>{t("orderCancelled.whenTransfer")}</p>}
    </>
  );
}

export function OrderCancelledEmail({ locale, order, link, asked }: OrderCancelledProps) {
  const t = customerText(locale);
  const wasPaid = order.payment.paid > 0;
  const lead = `${asked ? "asked" : "team"}${wasPaid ? "Paid" : ""}`;
  return (
    <Layout locale={locale} title={orderCancelledSubject({ locale, order })}>
      <h1 style={{ font: `300 34px/1.15 ${SERIF}`, margin: 0 }}>
        {t("orderCancelled.title", { number: order.number })}
      </h1>
      <p>
        <Linked locale={locale} text={t(`orderCancelled.${lead}`, { number: order.number })} />
      </p>
      {wasPaid && <MoneyBack locale={locale} order={order} />}
      <Button locale={locale} href={link} label={t("common.view")} />
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}
