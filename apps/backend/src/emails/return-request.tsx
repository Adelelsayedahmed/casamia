// The team's answer to a return, to the customer in the checkout's language (feature 005,
// contracts/emails.md, FR-037): accepted, with the pieces, how they come back, what the trip costs and
// what they get back; or declined, with the team's reason. Every word is in messages/*.json.
import type { ReturnView } from "../lib/order-returns";
import type { OrderView, OrderViewLine } from "../lib/order-view";
import { customerText, type Locale, money } from "./format";
import { Button, Foot, Layout, rule, SERIF, small } from "./layout";
import { Pieces } from "./pieces";

export interface ReturnRequestProps {
  locale: Locale;
  order: OrderView;
  /** An answered return of the order. */
  request: ReturnView;
  /** The order's private page. */
  link: string;
}

const declined = ({ status }: ReturnView) => status === "declined";

export const returnRequestSubject = ({
  locale,
  order,
  request,
}: Pick<ReturnRequestProps, "locale" | "order" | "request">) =>
  customerText(locale)(declined(request) ? "returnDeclined.subject" : "returnAccepted.subject", {
    number: order.number,
  });

/** The order's lines that come back, each with how many of it. */
export const linesBack = (order: OrderView, items: ReturnView["items"]): OrderViewLine[] =>
  items.map(({ lineId, quantity }) => ({
    ...(order.lines.find(({ id }) => id === lineId) as OrderViewLine),
    quantity,
  }));

const cell = { padding: "4px 0" };

export function ReturnRequestEmail(props: ReturnRequestProps) {
  const { locale, order, request, link } = props;
  const t = customerText(locale);
  const group = declined(request) ? "returnDeclined" : "returnAccepted";
  const rows: [string, string][] = [
    ...(request.tripFee === 0
      ? []
      : [[t("returnAccepted.trip"), `− ${money(request.tripFee, locale)}`] as [string, string]]),
    [t("returnAccepted.back"), money(request.offered, locale)],
  ];
  return (
    <Layout locale={locale} title={returnRequestSubject(props)}>
      <h1 style={{ font: `300 34px/1.15 ${SERIF}`, margin: 0 }}>{t(`${group}.title`)}</h1>
      {declined(request) ? (
        <>
          <p>{t("returnDeclined.lead", { number: order.number })}</p>
          <p>
            {t("returnDeclined.why")} <bdi>{request.answer}</bdi>
          </p>
          <p style={small}>{t("returnDeclined.question")}</p>
        </>
      ) : (
        <>
          <p>{t(`returnAccepted.${request.backBy}`, { number: order.number })}</p>
          <hr style={rule} />
          <Pieces locale={locale} lines={linesBack(order, request.items)} />
          <table
            role="presentation"
            width="100%"
            cellPadding={0}
            cellSpacing={0}
            style={{ fontSize: "14.5px" }}
          >
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label}>
                  <td style={cell}>{label}</td>
                  <td style={{ ...cell, textAlign: "end" }}>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {request.offered > 0 && <p style={small}>{t("returnAccepted.when")}</p>}
        </>
      )}
      <Button locale={locale} href={link} label={t("common.view")} />
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}
