// The returns asked for on an order's page (feature 005, FR-037, FR-040): each with where it stands and
// what happens next, its pieces and why, and what comes back. The money itself is under "Payment".
// "Ask to return" comes here once sent (`#returns`).
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { OrderLine, OrderReturn } from "@/lib/checkout/schema";
import { dayAndMonth } from "@/lib/dates";
import { formatPrice } from "@/lib/format/price";

interface Props {
  requests: OrderReturn[];
  lines: OrderLine[];
}

/** What an amount is, and the amount; the total under a line of its own. */
export function AmountRow({
  label,
  total = false,
  children,
}: {
  label: string;
  total?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex justify-between gap-3 ${total ? "mt-2 border-t border-line pt-3 pb-1 text-[17px] font-medium" : "py-1"}`}
    >
      <dt>{label}</dt>
      <dd className="whitespace-nowrap">{children}</dd>
    </div>
  );
}

/** What happens next, said until it is closed. */
function useNext() {
  const t = useTranslations("order.returns");
  return ({ status, backBy, offered, answer }: OrderReturn): string | null => {
    if (status === "sent") return t("sent");
    if (status === "accepted") return t(backBy);
    if (status === "received") return offered > 0 ? t("when") : null;
    return status === "declined" ? t("answer", { answer: answer as string }) : null;
  };
}

export function OrderReturns({ requests, lines }: Props) {
  const t = useTranslations("order.returns");
  const locale = useLocale();
  const next = useNext();
  const price = (amount: number) => formatPrice(amount, locale);
  return (
    <section id="returns" className="mt-[34px] scroll-mt-[120px]">
      <h2 className="font-serif text-[27px] leading-[1.15] font-normal">{t("title")}</h2>
      <ul>
        {requests.map((request) => {
          const { id, status, items, tripFee, offered, amount, sentBack, askedAt } = request;
          // Settled, but a transfer is still to be made, or Paymob's part has not gone through.
          const notSent = request.onItsWay > 0;
          const text = next(request);
          return (
            <li
              key={id}
              className="border-b border-line py-[18px] text-[14.5px] [overflow-wrap:anywhere]"
            >
              <h3 className="font-medium">{t(`status.${notSent ? "notSent" : status}`)}</h3>
              <p className="text-[13px] text-mute">
                {t("askedOn", { date: dayAndMonth(askedAt, locale) })}
              </p>
              {text !== null && <p className="mt-2">{text}</p>}
              <ul className="mt-2">
                {items.map(({ lineId, quantity, reason }) => (
                  <li key={lineId}>
                    <bdi>{lines.find((line) => line.id === lineId)?.title}</bdi>
                    {` × ${String(quantity)} · ${t(`reasons.${reason}`)}`}
                  </li>
                ))}
              </ul>
              <dl className="mt-2 max-w-[420px]">
                {(status === "sent" || status === "accepted" || status === "received") && (
                  <>
                    {tripFee > 0 && (
                      <AmountRow label={t("trip")}>
                        <bdi>− {price(tripFee)}</bdi>
                      </AmountRow>
                    )}
                    <AmountRow label={t("getBack")}>{price(offered)}</AmountRow>
                  </>
                )}
                {amount !== null && sentBack !== null && (
                  <>
                    <AmountRow label={t(notSent ? "goesBack" : "refunded")}>
                      {price(sentBack)}
                    </AmountRow>
                    {amount > sentBack && (
                      <AmountRow label={t("offOwed")}>{price(amount - sentBack)}</AmountRow>
                    )}
                  </>
                )}
              </dl>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
