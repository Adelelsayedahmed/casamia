// The order page's payment block (feature 004, FR-016, FR-024; "Payments the team records", question
// 5 A, Adel, 25 Dec 2026): how the order was placed to be paid, then every payment with its way,
// amount and day (a card online by its last four digits), one the team removed struck through; then
// what is paid and what is still to pay. With no payment yet, cash on delivery reads as in feature
// 003. Nothing to pay once cancelled.
import { useLocale, useTranslations } from "next-intl";
import { useWayName } from "@/components/checkout/useWayName";
import type { OrderPaymentLine, OrderView } from "@/lib/checkout/schema";
import { paymentDay } from "@/lib/dates";
import { formatPrice } from "@/lib/format/price";

interface Props {
  payment: OrderView["payment"];
  cancelled: boolean;
  className: string;
  titleClassName: string;
}

const ROW = "flex justify-between gap-4";

export function OrderPayment({ payment, cancelled, className, titleClassName }: Props) {
  const t = useTranslations("order");
  const wayName = useWayName();
  const locale = useLocale();
  const { method, payments, paid, stillToPay } = payment;
  const nameOf = ({ way, online }: OrderPaymentLine) => {
    if (online === null) return t(`ways.${way as Exclude<typeof way, "online">}`);
    return online.cardLast4 === null
      ? wayName(online.method)
      : t("cardEnding", { last4: online.cardLast4 });
  };
  return (
    <div className={className}>
      <h3 className={titleClassName}>{t("payment")}</h3>
      <p>{method === "online" ? t("paidOnline") : t("cod")}</p>
      {payments.length > 0 && (
        <ul className="mt-2.5 mb-2.5 border-y border-line">
          {payments.map((line, index) => {
            const Text = line.removed ? "s" : "span";
            return (
              <li key={index} className="border-line py-2.5 not-first:border-t">
                <p className={ROW}>
                  <Text>{nameOf(line)}</Text>{" "}
                  <Text className="whitespace-nowrap">{formatPrice(line.amount, locale)}</Text>
                </p>
                <p className="text-[13px]">
                  {paymentDay(line.paidOn, locale)}
                  {line.removed && ` · ${t("removed")}`}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {cancelled ? (
        <p>{t("nothing")}</p>
      ) : payments.length === 0 ? (
        <p>{t("toPay", { total: formatPrice(stillToPay, locale) })}</p>
      ) : (
        <>
          <p className={ROW}>
            <span>{t("paid")}</span> <span>{formatPrice(paid, locale)}</span>
          </p>
          {stillToPay > 0 && (
            <p className={`${ROW} font-medium`}>
              <span>{t("stillToPay")}</span> <span>{formatPrice(stillToPay, locale)}</span>
            </p>
          )}
        </>
      )}
    </div>
  );
}
