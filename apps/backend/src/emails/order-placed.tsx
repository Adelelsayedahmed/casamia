// "Order placed", to the customer in the checkout's language (contracts/emails.md, FR-027, Adel's
// pick A): the thanks, the link to the order's page, the lines with their photos, the fee, the
// total and its VAT, the address, cash on delivery and its note, and what happens next. Every word
// is in messages/en.json and ar.json.
import { formatMobile } from "@casamia/phone";
import type { OrderView } from "../lib/order-view";
import { sizeText } from "../lib/size-text";
import { customerText, direction, listOf, type Locale, money } from "./format";
import { h2, INK, Layout, LINE, MUTE, PAPER, rule, SERIF, small, TILE } from "./layout";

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

const row = (label: string, value: string, strong = false) => (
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

export function OrderPlacedEmail({ locale, order, governorate, link }: OrderPlacedProps) {
  const t = customerText(locale);
  const m = (amount: number) => money(amount, locale);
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
      <p>{t("orderPlaced.lead", { number: order.number })}</p>
      <a
        href={link}
        style={{
          display: "inline-block",
          background: INK,
          color: PAPER,
          padding: "14px 26px",
          fontSize: locale === "ar" ? "14px" : "12.5px",
          letterSpacing: locale === "ar" ? 0 : "0.12em",
          textTransform: "uppercase",
          textDecoration: "none",
          margin: "20px 0 8px",
        }}
      >
        {t("orderPlaced.view")}
      </a>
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
          {row(
            t("orderPlaced.delivery", { governorate }),
            order.deliveryFee === 0 ? t("orderPlaced.free") : m(order.deliveryFee),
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
      <p style={{ margin: 0 }}>{t("orderPlaced.cod")}</p>
      <p style={small}>{t("orderPlaced.codNote")}</p>
      <hr style={rule} />
      <h2 style={h2}>{t("orderPlaced.nextTitle")}</h2>
      <p style={{ margin: 0 }}>
        {madeText({ locale, order })} {t("orderPlaced.call")}
      </p>
      <p
        dir={direction(locale)}
        style={{ fontSize: "12.5px", color: MUTE, textAlign: "center", marginTop: "30px" }}
      >
        {t("orderPlaced.foot")}
      </p>
    </Layout>
  );
}
