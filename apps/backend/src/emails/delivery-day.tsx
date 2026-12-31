// "Delivery day", to the customer in the checkout's language each time the team sets or changes the day
// or its hours (feature 005, contracts/emails.md, FR-012): the day and hours, the courier if one brings
// it, where it goes and the cash to pay. Every word is in messages/*.json.
import type { DeliveryView, OrderView } from "../lib/order-view";
import { DeliveryAddress } from "./address";
import { customerText, firstName, type Locale, money } from "./format";
import { Button, Foot, h2, Layout, rule, SERIF, small } from "./layout";
import { Linked } from "./linked";
import { PlannedDay } from "./planned-day";
import { longDay } from "./slot";

export interface DeliveryDayProps {
  locale: Locale;
  /** An order with a delivery day. */
  order: OrderView & { delivery: DeliveryView };
  /** The governorate's name in the email's language. */
  governorate: string;
  /** Another day or other hours were set before. */
  moved: boolean;
  /** The order's private page. */
  link: string;
}

export const deliveryDaySubject = ({
  locale,
  order,
  moved,
}: Pick<DeliveryDayProps, "locale" | "order" | "moved">) =>
  customerText(locale)(moved ? "deliveryDay.movedSubject" : "deliveryDay.subject", {
    number: order.number,
    day: longDay(order.delivery.day, locale),
  });

export function DeliveryDayEmail(props: DeliveryDayProps) {
  const { locale, order, governorate, moved, link } = props;
  const t = customerText(locale);
  const { stillToPay } = order.payment;
  return (
    <Layout locale={locale} title={deliveryDaySubject(props)}>
      <h1 style={{ font: `300 38px/1.1 ${SERIF}`, margin: 0 }}>
        {t(moved ? "deliveryDay.movedHello" : "deliveryDay.hello", {
          name: firstName(order.contact.name),
        })}
      </h1>
      <p style={{ margin: "14px 0 0" }}>{t("deliveryDay.lead", { number: order.number })}</p>
      <PlannedDay locale={locale} delivery={order.delivery} />
      <Button locale={locale} href={link} label={t("common.view")} />
      <hr style={rule} />
      <h2 style={h2}>{t("orderPlaced.address")}</h2>
      <DeliveryAddress locale={locale} order={order} governorate={governorate} />
      {stillToPay > 0 && (
        <p style={{ fontWeight: 600 }}>
          {t("deliveryDay.toPay", { amount: money(stillToPay, locale) })}
        </p>
      )}
      <hr style={rule} />
      <p style={{ ...small, margin: 0 }}>
        <Linked locale={locale} text={t("deliveryDay.another")} />
      </p>
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}
