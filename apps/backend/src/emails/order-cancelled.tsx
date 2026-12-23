// "Order cancelled", to the customer in the checkout's language (contracts/emails.md, FR-023,
// FR-027, Adel's pick A, 22 Dec 2026): that the order is cancelled and there is nothing to pay,
// "as you asked" when it followed the customer's request, and "View your order". Every word is in
// messages/*.json.
import type { OrderView } from "../lib/order-view";
import { customerText, type Locale } from "./format";
import { Button, Foot, Layout, SERIF } from "./layout";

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

export function OrderCancelledEmail({ locale, order, link, asked }: OrderCancelledProps) {
  const t = customerText(locale);
  return (
    <Layout locale={locale} title={orderCancelledSubject({ locale, order })}>
      <h1 style={{ font: `300 34px/1.15 ${SERIF}`, margin: 0 }}>
        {t("orderCancelled.title", { number: order.number })}
      </h1>
      <p>{t(asked ? "orderCancelled.asked" : "orderCancelled.team", { number: order.number })}</p>
      <Button locale={locale} href={link} label={t("common.view")} />
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}
