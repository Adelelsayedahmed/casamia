// A return, to the team in English (feature 005, contracts/emails.md, FR-037, FR-040): one a customer
// asks for, with its pieces, reasons and what they were told they get back; and one whose pieces are
// back, with the day its refund is due. Every word is in messages/team.json.
import type { ReactNode } from "react";
import type { Reason } from "../modules/return-request/values";
import type { PanelReturn } from "../lib/order-returns";
import { dayMonthYear, money, teamText as t } from "./format";
import { TeamLayout } from "./team-layout";

export interface NewReturnProps {
  number: number;
  name: string;
  mobile: string;
  /** The return, as the team's panel has it. */
  request: PanelReturn;
  /** The order's page in the back office. */
  link: string;
}

/** Its pieces are back: the money is to be sent. */
const isBack = ({ status }: PanelReturn) => status === "received";
const group = (request: PanelReturn) => (isBack(request) ? "returnToRefund" : "newReturn");

export const newReturnSubject = ({ number, request }: Pick<NewReturnProps, "number" | "request">) =>
  t(`${group(request)}.subject`, { number });

const REASON_TEXTS: Record<Reason, string> = {
  changed_mind: "newReturn.changedMind",
  faulty: "newReturn.faulty",
  wrong_piece: "newReturn.wrongPiece",
};

export function NewReturnEmail(props: NewReturnProps) {
  const { number, name, mobile, request, link } = props;
  const pieces = <Items items={request.items} />;
  const said = <bdi>{request.explanation ?? t("newReturn.none")}</bdi>;
  // Once its pieces are back, what the Owner is asked to send.
  const offered = <strong>{money(request.comesTo ?? request.offered, "en")}</strong>;
  const rows: [string, ReactNode][] = [
    [t("newReturn.customer"), name],
    [t("newReturn.mobile"), mobile],
    [t("newReturn.pieces"), pieces],
    [t("newReturn.explanation"), said],
    [t("newReturn.how"), t(`newReturn.${request.backBy}`)],
    [t("newReturn.offered"), offered],
  ];
  if (request.refundDue !== null) {
    rows.push([t("returnToRefund.due"), dayMonthYear(request.refundDue, "en")]);
  }
  return (
    <TeamLayout
      title={newReturnSubject(props)}
      heading={newReturnSubject({ number, request })}
      rows={rows}
      link={link}
      label={t("newReturn.open")}
    >
      <p style={{ margin: "0 0 14px", color: "#3f3f46" }}>{t(`${group(request)}.note`)}</p>
    </TeamLayout>
  );
}

const Items = ({ items }: { items: PanelReturn["items"] }) => (
  <>
    {items.map((item) => (
      <div key={item.lineId}>
        {t("newReturn.piece", {
          count: item.quantity,
          name: [item.name, ...item.options.map(({ value }) => value)].join(", "),
          reason: t(REASON_TEXTS[item.reason]),
        })}
      </div>
    ))}
  </>
);
