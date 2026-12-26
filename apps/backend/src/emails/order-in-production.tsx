// "In production", to the customer in the checkout's language when the workshop starts on their order
// (feature 005, contracts/emails.md, FR-012): the pieces being made, that everything arrives together
// when some were ready, and that we write again once it is ready. Every word is in messages/*.json.
import type { OrderView } from "../lib/order-view";
import { customerText, firstName, type Locale } from "./format";
import { Button, Foot, Layout, rule, SERIF } from "./layout";
import { Pieces } from "./pieces";

export interface OrderInProductionProps {
  locale: Locale;
  order: OrderView;
  /** The order's private page. */
  link: string;
}

export const orderInProductionSubject = ({
  locale,
  order,
}: Pick<OrderInProductionProps, "locale" | "order">) =>
  customerText(locale)("orderInProduction.subject", { number: order.number });

export function OrderInProductionEmail({ locale, order, link }: OrderInProductionProps) {
  const t = customerText(locale);
  const made = order.lines.filter(({ madeToOrder }) => madeToOrder);
  return (
    <Layout locale={locale} title={orderInProductionSubject({ locale, order })}>
      <h1 style={{ font: `300 38px/1.1 ${SERIF}`, margin: 0 }}>
        {t("orderInProduction.hello", { name: firstName(order.contact.name) })}
      </h1>
      <p>
        {t(order.delivery === null ? "orderInProduction.lead" : "orderInProduction.leadPlanned", {
          number: order.number,
        })}
      </p>
      {order.together !== null && <p>{t("orderInProduction.together")}</p>}
      <hr style={rule} />
      <Pieces locale={locale} lines={made} />
      <Button locale={locale} href={link} label={t("common.view")} />
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}
