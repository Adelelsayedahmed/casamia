// "Order delivered", to the customer in the checkout's language (contracts/emails.md, FR-027,
// Adel's pick A, 22 Dec 2026): like "Order placed", with the thanks and the day, each piece with
// its photo and its own "Write a review", "View your order" and WhatsApp for returns. Each "Write a
// review" opens the order's page with that piece's review form open (`?review={productId}`, Adel's
// pick A, 24 Dec 2026). "Paid in full" once nothing is left to pay, the cash collected on delivery
// included (feature 004, Adel's pick A, 25 Dec 2026). Every word is in messages/*.json.
import type { OrderView } from "../lib/order-view";
import { customerText, dayMonth, firstName, type Locale, money } from "./format";
import { Button, Foot, h2, Layout, rule, SERIF, small, TILE } from "./layout";

export interface OrderDeliveredProps {
  locale: Locale;
  /** A delivered order: its `statusAt` is the day. */
  order: OrderView;
  /** The order's private page. */
  link: string;
}

export const orderDeliveredSubject = ({
  locale,
  order,
}: Pick<OrderDeliveredProps, "locale" | "order">) =>
  customerText(locale)("orderDelivered.subject", { number: order.number });

export function OrderDeliveredEmail({ locale, order, link }: OrderDeliveredProps) {
  const t = customerText(locale);
  return (
    <Layout locale={locale} title={orderDeliveredSubject({ locale, order })}>
      <h1 style={{ font: `300 38px/1.1 ${SERIF}`, margin: 0 }}>
        {t("orderDelivered.hello", { name: firstName(order.contact.name) })}
      </h1>
      <p>
        {t("orderDelivered.lead", {
          number: order.number,
          date: dayMonth(order.statusAt as string, locale),
        })}
      </p>
      {order.payment.stillToPay === 0 && (
        <p style={{ fontWeight: 600 }}>
          {t("orderDelivered.paidInFull", { amount: money(order.total, locale) })}
        </p>
      )}
      <hr style={rule} />
      <h2 style={h2}>{t("orderDelivered.reviewTitle")}</h2>
      <p style={small}>{t("orderDelivered.reviewText")}</p>
      <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}>
        <tbody>
          {order.lines.map((line, at) => (
            <tr key={at}>
              <td style={{ width: "64px", padding: "0 0 12px", verticalAlign: "top" }}>
                {line.thumbnail === null ? (
                  <div style={{ width: "64px", height: "64px", background: TILE }} />
                ) : (
                  <img
                    src={line.thumbnail}
                    alt=""
                    width={64}
                    height={64}
                    style={{ display: "block", objectFit: "cover", background: TILE }}
                  />
                )}
              </td>
              <td style={{ padding: "0 14px 12px", verticalAlign: "top" }}>
                <div style={{ font: `400 19px/1.2 ${SERIF}` }}>{line.title}</div>
                <div style={small}>
                  {line.options.map((option) => option.value).join(t("orderPlaced.comma"))}
                </div>
                <a
                  href={`${link}?review=${encodeURIComponent(line.productId)}`}
                  style={{ ...small, color: "inherit" }}
                >
                  {t("orderDelivered.write")}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button locale={locale} href={link} label={t("common.view")} />
      <hr style={rule} />
      <p style={{ ...small, margin: 0 }}>{t("orderDelivered.returns")}</p>
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}
