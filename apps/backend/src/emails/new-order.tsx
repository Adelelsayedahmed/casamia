// "New order", to the team in English (contracts/emails.md, D24, Adel's pick: plain): the number,
// the customer, the mobile, the governorate, the total, the checkout's language and the link to the
// order in the back office. Every word is in messages/team.json.
import { money, teamText as t } from "./format";

export interface NewOrderProps {
  number: number;
  name: string;
  mobile: string;
  /** The governorate's English name. */
  governorate: string;
  total: number;
  locale: "en" | "ar";
  /** The order's page in the back office. */
  link: string;
}

export const newOrderSubject = ({ number, total }: Pick<NewOrderProps, "number" | "total">) =>
  t("newOrder.subject", { number, total: money(total, "en") });

export function NewOrderEmail(props: NewOrderProps) {
  const rows: [string, string][] = [
    [t("newOrder.customer"), props.name],
    [t("newOrder.mobile"), props.mobile],
    [t("newOrder.governorate"), props.governorate],
    [t("newOrder.total"), t("newOrder.totalValue", { total: money(props.total, "en") })],
    [t("newOrder.language"), t(`newOrder.${props.locale}`)],
  ];
  return (
    <html lang="en" dir="ltr">
      <head>
        <meta charSet="utf-8" />
        <title>{newOrderSubject(props)}</title>
      </head>
      <body
        style={{
          margin: 0,
          padding: "34px 0",
          background: "#fafafa",
          color: "#18181b",
          font: "14px/1.5 Inter, Arial, Helvetica, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: "600px",
            margin: "0 auto",
            background: "#fff",
            border: "1px solid #e4e4e7",
            padding: "28px 32px",
          }}
        >
          <b style={{ fontSize: "16px" }}>{t("newOrder.title", { number: props.number })}</b>
          <table role="presentation" cellPadding={0} cellSpacing={0} style={{ margin: "16px 0" }}>
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label}>
                  <td style={{ color: "#71717a", padding: "3px 12px 3px 0", width: "120px" }}>
                    {label}
                  </td>
                  <td style={{ padding: "3px 0" }}>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <a
            href={props.link}
            style={{
              display: "inline-block",
              background: "#18181b",
              color: "#fff",
              borderRadius: "6px",
              padding: "9px 16px",
              fontWeight: 500,
              textDecoration: "none",
            }}
          >
            {t("newOrder.open")}
          </a>
        </div>
      </body>
    </html>
  );
}
