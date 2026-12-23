// An order's status (feature 003, FR-024; docs/homepage-design.md "Following an order", question 1
// B): two steps on a line, Placed to Delivered (grey until it happens) or to Cancelled, each with
// its day in Egypt. Under it, a note when there is something to say: a request to cancel waiting
// or declined, WhatsApp for a delivered order's returns, or nothing to pay once cancelled. The
// note's place is a polite live region, so the note a request brings is read out.
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { OrderView } from "@/lib/checkout/schema";
import { dayAndMonth, shortDay } from "@/lib/dates";
import { whatsAppHref } from "@/lib/whatsapp";

interface Props {
  order: OrderView;
  /** The shop's WhatsApp number; "" when it has none, and the words stay without a link. */
  whatsApp: string;
}

const dot = (on: boolean) =>
  `size-2.5 shrink-0 rounded-full border border-ink ${on ? "bg-ink" : ""}`;

/** The note's id: "Ask to cancel" puts focus there once sent, where the page then says why. */
export const ORDER_NOTE = "order-note";

export function OrderStatus({ order, whatsApp }: Props) {
  const t = useTranslations("order");
  const locale = useLocale();
  const ended = order.status !== "placed";
  const request = order.cancelRequest;
  const wa = (words: ReactNode) =>
    whatsApp === "" ? (
      words
    ) : (
      <a href={whatsAppHref(whatsApp)} className="border-b border-current font-medium">
        {words}
      </a>
    );
  const note =
    order.status === "delivered"
      ? t.rich("deliveredNote", { wa })
      : order.status === "cancelled"
        ? t("cancelledNote")
        : request?.status === "waiting"
          ? t("asked", { date: dayAndMonth(request.at, locale) })
          : request?.status === "declined"
            ? t.rich("declined", { date: dayAndMonth(request.at, locale), wa })
            : null;

  return (
    <>
      <ol
        aria-label={t("statusTitle")}
        className="mt-[22px] flex items-center gap-2.5 text-[13.5px]"
      >
        <li aria-current={ended ? undefined : "step"} className="flex shrink-0 items-center gap-2">
          <span aria-hidden="true" className={dot(true)} />
          {t("placed")} {shortDay(order.placedAt, locale)}
        </li>
        <li
          aria-current={ended ? "step" : undefined}
          className={`flex min-w-0 flex-1 items-center gap-2 before:me-0.5 before:h-px before:flex-1 ${
            ended ? "before:bg-ink" : "text-mute before:bg-line"
          }`}
        >
          <span aria-hidden="true" className={dot(ended)} />
          {order.status === "placed" ? (
            <>
              {t("delivered")}
              <span className="sr-only">{t("notYet")}</span>
            </>
          ) : (
            <>
              {t(order.status)} {shortDay(order.statusAt as string, locale)}
            </>
          )}
        </li>
      </ol>
      <div id={ORDER_NOTE} tabIndex={-1} aria-live="polite" className="outline-none">
        {note !== null && (
          <p className="mt-[22px] bg-paper2 px-[18px] py-4 text-[14.5px] break-words">{note}</p>
        )}
      </div>
    </>
  );
}
