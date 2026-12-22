// "New order", to the team in English (contracts/emails.md, D24, Adel's pick: plain): the number,
// the customer, the mobile, the governorate, the total, the checkout's language and the link to the
// order in the back office. Every word is in messages/team.json.
import { money, teamText as t } from "./format";
import { TeamLayout } from "./team-layout";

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
  return (
    <TeamLayout
      title={newOrderSubject(props)}
      heading={t("newOrder.title", { number: props.number })}
      rows={[
        [t("newOrder.customer"), props.name],
        [t("newOrder.mobile"), props.mobile],
        [t("newOrder.governorate"), props.governorate],
        [t("newOrder.total"), t("newOrder.totalValue", { total: money(props.total, "en") })],
        [t("newOrder.language"), t(`newOrder.${props.locale}`)],
      ]}
      link={props.link}
      label={t("newOrder.open")}
    />
  );
}
