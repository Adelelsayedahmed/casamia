// "Ready", to the customer in the checkout's language when their order can be delivered (feature 005,
// contracts/emails.md, FR-012): its pieces, and that we call to agree on a day, or the day when it is
// already set. Every word is in messages/*.json.
import type { OrderView } from "../lib/order-view";
import { customerText, firstName, type Locale } from "./format";
import { Button, Foot, Layout, rule, SERIF } from "./layout";
import { Pieces } from "./pieces";
import { PlannedDay } from "./planned-day";

export interface OrderReadyProps {
  locale: Locale;
  order: OrderView;
  /** The order's private page. */
  link: string;
}

export const orderReadySubject = ({ locale, order }: Pick<OrderReadyProps, "locale" | "order">) =>
  customerText(locale)("orderReady.subject", { number: order.number });

export function OrderReadyEmail({ locale, order, link }: OrderReadyProps) {
  const t = customerText(locale);
  return (
    <Layout locale={locale} title={orderReadySubject({ locale, order })}>
      <h1 style={{ font: `300 38px/1.1 ${SERIF}`, margin: 0 }}>
        {t("orderReady.hello", { name: firstName(order.contact.name) })}
      </h1>
      {order.delivery === null ? (
        <p>{t("orderReady.lead", { number: order.number })}</p>
      ) : (
        <>
          <p>{t("orderReady.leadPlanned", { number: order.number })}</p>
          <PlannedDay locale={locale} delivery={order.delivery} />
        </>
      )}
      <hr style={rule} />
      <Pieces locale={locale} lines={order.lines} />
      <Button locale={locale} href={link} label={t("common.view")} />
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}
