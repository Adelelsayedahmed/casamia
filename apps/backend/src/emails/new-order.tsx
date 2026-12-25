// "New order", to the team in English (contracts/emails.md, D24, Adel's pick: plain): the number,
// the customer, the mobile, the governorate, a coupon code's discount, a fee an offer waived (Adel,
// 23 Dec 2026), the total, the checkout's language and the link to the order in the back office.
// Every word is in messages/team.json.
import { money, teamText as t } from "./format";
import { TeamLayout } from "./team-layout";

export interface NewOrderProps {
  number: number;
  name: string;
  mobile: string;
  /** The governorate's English name. */
  governorate: string;
  total: number;
  /** The coupon code and its discount. */
  coupon: { code: string; discount: number } | null;
  /** The delivery fee an offer waived, and the offer's name. */
  waivedFee: { fee: number; offer: string } | null;
  /** Paid online on Paymob's page (feature 004); otherwise cash on delivery. */
  paidOnline: boolean;
  locale: "en" | "ar";
  /** The order's page in the back office. */
  link: string;
}

export const newOrderSubject = ({ number, total }: Pick<NewOrderProps, "number" | "total">) =>
  t("newOrder.subject", { number, total: money(total, "en") });

export function NewOrderEmail(props: NewOrderProps) {
  const { coupon, waivedFee } = props;
  const rows: [string, string][] = [
    [t("newOrder.customer"), props.name],
    [t("newOrder.mobile"), props.mobile],
    [t("newOrder.governorate"), props.governorate],
  ];
  if (coupon !== null) {
    rows.push([
      t("newOrder.code"),
      t("newOrder.codeValue", { code: coupon.code, discount: money(coupon.discount, "en") }),
    ]);
  }
  if (waivedFee !== null) {
    rows.push([
      t("newOrder.delivery"),
      t("newOrder.waived", {
        governorate: props.governorate,
        fee: money(waivedFee.fee, "en"),
        offer: waivedFee.offer,
      }),
    ]);
  }
  rows.push(
    [
      t("newOrder.total"),
      t(props.paidOnline ? "newOrder.totalPaidOnline" : "newOrder.totalValue", {
        total: money(props.total, "en"),
      }),
    ],
    [t("newOrder.language"), t(`newOrder.${props.locale}`)],
  );
  return (
    <TeamLayout
      title={newOrderSubject(props)}
      heading={t("newOrder.title", { number: props.number })}
      rows={rows}
      link={props.link}
      label={t("newOrder.open")}
    />
  );
}
