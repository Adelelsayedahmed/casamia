// The order page's payment block (feature 004, FR-016, FR-024; "Paying online", question 5 A): how
// the order is paid, each payment made online with its way and day (the card's last four digits,
// or the way's name), and what is paid or left to pay. Nothing to pay once cancelled. Cash on
// delivery reads as in feature 003.
import { useLocale, useTranslations } from "next-intl";
import { useWayName } from "@/components/checkout/useWayName";
import type { OrderView } from "@/lib/checkout/schema";
import { paymentDay } from "@/lib/dates";
import { formatPrice } from "@/lib/format/price";

interface Props {
  payment: OrderView["payment"];
  cancelled: boolean;
  className: string;
  titleClassName: string;
}

export function OrderPayment({ payment, cancelled, className, titleClassName }: Props) {
  const t = useTranslations("order");
  const wayName = useWayName();
  const locale = useLocale();
  return (
    <div className={className}>
      <h3 className={titleClassName}>{t("payment")}</h3>
      {payment.method === "online" ? (
        <>
          <p>{t("paidOnline")}</p>
          {payment.payments.flatMap(({ online, paidOn, removed }, index) =>
            removed || online === null
              ? []
              : [
                  <p key={index}>
                    {online.cardLast4 === null
                      ? wayName(online.method)
                      : t("cardEnding", { last4: online.cardLast4 })}
                    {" · "}
                    {paymentDay(paidOn, locale)}
                  </p>,
                ],
          )}
        </>
      ) : (
        <p>{t("cod")}</p>
      )}
      <p>
        {cancelled
          ? t("nothing")
          : payment.stillToPay === 0
            ? t("paid", { total: formatPrice(payment.paid, locale) })
            : t("toPay", { total: formatPrice(payment.stillToPay, locale) })}
      </p>
    </div>
  );
}
