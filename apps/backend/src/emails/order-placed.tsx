// "Order placed", to the customer in the checkout's language (contracts/emails.md, FR-027, Adel's
// pick A): the thanks, the link to the order's page, the lines with their photos, a coupon code's
// discount, the fee (crossed out once an offer waives it), the total and its VAT, the address, cash on delivery and its note, and what happens next. Every word
// is in messages/en.json and ar.json.
import { formatMobile } from "@casamia/phone";
import type { ReactNode } from "react";
import type { OrderPaymentLine } from "../lib/order-payments";
import type { OrderView } from "../lib/order-view";
import { sizeText } from "../lib/size-text";
import { customerText, listOf, type Locale, money } from "./format";
import { Button, Foot, h2, Layout, LINE, rule, SERIF, small, TILE } from "./layout";

export interface OrderPlacedProps {
  locale: Locale;
  order: OrderView;
  /** The governorate's name in the email's language. */
  governorate: string;
  /** The order's private page. */
  link: string;
}

/** What happens next for the pieces the workshop makes (FR-017). */
export function madeText({ locale, order }: Pick<OrderPlacedProps, "locale" | "order">): string {
  const t = customerText(locale);
  const made = order.lines.filter((line) => line.leadTimeWeeks !== null);
  if (made.length === 0) return t("orderPlaced.prepared");
  const names = [...new Set(made.map((line) => line.title))];
  return t("orderPlaced.made", {
    names: listOf(names, locale),
    count: names.length,
    weeks: Math.max(...made.map((line) => line.leadTimeWeeks as number)),
  });
}

export const orderPlacedSubject = ({ locale, order }: Pick<OrderPlacedProps, "locale" | "order">) =>
  customerText(locale)("orderPlaced.subject", { number: order.number });

const row = (label: string, value: ReactNode, strong = false) => (
  <tr>
    <td style={{ padding: strong ? "10px 0 3px" : "3px 0", fontWeight: strong ? 600 : 400 }}>
      {label}
    </td>
    <td
      style={{
        padding: strong ? "10px 0 3px" : "3px 0",
        textAlign: "end",
        fontWeight: strong ? 600 : 400,
        whiteSpace: "nowrap",
      }}
    >
      {value}
    </td>
  </tr>
);

/** How Paymob took the money: "Card ending 4242", or the way's name (feature 004). */
function wayText(locale: Locale, online: NonNullable<OrderPaymentLine["online"]>): string {
  const t = customerText(locale);
  return online.method === "card" && online.cardLast4 !== null
    ? t("orderPlaced.wayCardEnding", { last4: online.cardLast4 })
    : t(`orderPlaced.way_${online.method}`);
}

export function OrderPlacedEmail({ locale, order, governorate, link }: OrderPlacedProps) {
  const t = customerText(locale);
  const m = (amount: number) => money(amount, locale);
  // Paid online (feature 004): placed only once Paymob confirmed it, so its payment is on it.
  const paid =
    order.payment.method === "online"
      ? order.payment.payments.find((p) => p.way === "online")
      : undefined;
  const a = order.address;
  const comma = t("orderPlaced.comma");
  const street = [
    a.street,
    t("orderPlaced.building", { value: a.building }),
    ...(a.floor === null ? [] : [t("orderPlaced.floor", { value: a.floor })]),
    ...(a.apartment === null ? [] : [t("orderPlaced.apartment", { value: a.apartment })]),
  ].join(comma);
  const count = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <Layout locale={locale} title={orderPlacedSubject({ locale, order })}>
      <h1 style={{ font: `300 38px/1.1 ${SERIF}`, margin: 0 }}>
        {t("orderPlaced.hello", { name: order.contact.name })}
      </h1>
      <p>
        {t(paid === undefined ? "orderPlaced.lead" : "orderPlaced.leadPaid", {
          number: order.number,
        })}
      </p>
      <Button locale={locale} href={link} label={t("common.view")} />
      <hr style={rule} />
      <h2 style={h2}>{t("orderPlaced.lines")}</h2>
      <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}>
        <tbody>
          {order.lines.map((line, at) => (
            <tr key={at}>
              <td style={{ width: "80px", padding: "0 0 14px", verticalAlign: "top" }}>
                {line.thumbnail === null ? (
                  <div style={{ width: "80px", height: "80px", background: TILE }} />
                ) : (
                  <img
                    src={line.thumbnail}
                    alt=""
                    width={80}
                    height={80}
                    style={{ display: "block", objectFit: "cover", background: TILE }}
                  />
                )}
              </td>
              <td style={{ padding: "0 14px 14px", verticalAlign: "top" }}>
                <div style={{ font: `400 19px/1.2 ${SERIF}` }}>{line.title}</div>
                <div style={small}>
                  {[
                    ...line.options.map((option) => option.value),
                    ...(line.customSize === null
                      ? []
                      : [
                          t("orderPlaced.customSize", {
                            size: sizeText(line.customSize),
                          }),
                        ]),
                    t("orderPlaced.quantity", { count: line.quantity }),
                  ].join(comma)}
                </div>
              </td>
              <td
                style={{
                  padding: "0 0 14px",
                  verticalAlign: "top",
                  textAlign: "end",
                  whiteSpace: "nowrap",
                }}
              >
                {m(line.lineTotal)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <table
        role="presentation"
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        style={{ fontSize: "14.5px" }}
      >
        <tbody>
          {row(t("orderPlaced.pieces", { count }), m(order.pieces))}
          {order.coupon !== null &&
            row(
              t("orderPlaced.code", { code: order.coupon.code }),
              `− ${m(order.coupon.discount)}`,
            )}
          {row(
            t("orderPlaced.delivery", { governorate }),
            order.deliveryWaived ? (
              <>
                <s>{m(order.deliveryFee)}</s> {t("orderPlaced.free")}
              </>
            ) : order.deliveryFee === 0 ? (
              t("orderPlaced.free")
            ) : (
              m(order.deliveryFee)
            ),
          )}
          {row(t("orderPlaced.total"), m(order.total), true)}
        </tbody>
      </table>
      <p style={{ ...small, margin: "4px 0 0", borderTop: `1px solid ${LINE}`, paddingTop: "4px" }}>
        {t("orderPlaced.vat", { vat: m(order.vat) })}
      </p>
      <hr style={rule} />
      <h2 style={h2}>{t("orderPlaced.address")}</h2>
      <p style={{ margin: 0 }}>
        {order.contact.name}
        <br />
        <span dir="ltr">{formatMobile(order.contact.mobile)}</span>
        <br />
        {street}
        <br />
        {[a.city, governorate].join(comma)}
        {a.landmark === null ? null : (
          <>
            <br />
            {a.landmark}
          </>
        )}
      </p>
      <hr style={rule} />
      <h2 style={h2}>{t("orderPlaced.payment")}</h2>
      {paid === undefined ? (
        <>
          <p style={{ margin: 0 }}>{t("orderPlaced.cod")}</p>
          <p style={small}>{t("orderPlaced.codNote")}</p>
        </>
      ) : (
        <p style={{ margin: 0 }}>
          {t("orderPlaced.paidOnline", {
            amount: m(paid.amount),
            // A payment made online carries how it was made.
            way: wayText(locale, paid.online as NonNullable<OrderPaymentLine["online"]>),
          })}
        </p>
      )}
      <hr style={rule} />
      <h2 style={h2}>{t("orderPlaced.nextTitle")}</h2>
      <p style={{ margin: 0 }}>
        {madeText({ locale, order })} {t("orderPlaced.call")}
      </p>
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}
