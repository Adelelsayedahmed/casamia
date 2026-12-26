// An order's status (feature 003, FR-024; docs/homepage-design.md "Following an order", question 1
// B): its steps (OrderSteps.tsx), from Placed to Delivered or Cancelled. Under them, a note when there is something to say: a request to cancel waiting
// or declined, WhatsApp for a delivered order's returns, or nothing to pay once cancelled. The
// note's place is a polite live region, so the note a request brings is read out.
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { OrderView } from "@/lib/checkout/schema";
import { dayAndMonth } from "@/lib/dates";
import { whatsAppHref } from "@/lib/whatsapp";
import { OrderSteps } from "./OrderSteps";

interface Props {
  order: OrderView;
  /** The shop's WhatsApp number; "" when it has none, and the words stay without a link. */
  whatsApp: string;
}

/** The note's id: "Ask to cancel" puts focus there once sent, where the page then says why. */
export const ORDER_NOTE = "order-note";

export function OrderStatus({ order, whatsApp }: Props) {
  const t = useTranslations("order");
  const locale = useLocale();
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
      <OrderSteps steps={order.steps} delivery={order.delivery} />
      <div id={ORDER_NOTE} tabIndex={-1} aria-live="polite" className="outline-none">
        {note !== null && (
          <p className="mt-[22px] bg-paper2 px-[18px] py-4 text-[14.5px] break-words">{note}</p>
        )}
      </div>
    </>
  );
}
