// An order's status (feature 003, FR-024; docs/homepage-design.md "Following an order", question 1
// B): its steps (OrderSteps.tsx), from Placed to Delivered or Cancelled. Under them, a note when there
// is something to say: a request to cancel waiting or declined, until when a delivered order's pieces
// can be returned and "Ask to return" (feature 005, FR-034), or nothing to pay once cancelled. The
// note's place is a polite live region, so the note a request brings is read out.
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { OrderView } from "@/lib/checkout/schema";
import { Link } from "@/components/ui/Link";
import { dayAndMonth, formatDay } from "@/lib/dates";
import { paths } from "@/lib/routes";
import { whatsAppHref } from "@/lib/whatsapp";
import { OrderSteps } from "./OrderSteps";

interface Props {
  order: OrderView;
  /** The shop's WhatsApp number; "" when it has none, and the words stay without a link. */
  whatsApp: string;
  /** "Ask to return" for this order, while something can be returned. */
  returnPath: string;
}

/** The note's id: "Ask to cancel" puts focus there once sent, where the page then says why. */
export const ORDER_NOTE = "order-note";

export function OrderStatus({ order, whatsApp, returnPath }: Props) {
  const t = useTranslations("order");
  const locale = useLocale();
  const request = order.cancelRequest;
  const { offer } = order.returns;
  const wa = (words: ReactNode) =>
    whatsApp === "" ? (
      words
    ) : (
      <a href={whatsAppHref(whatsApp)} className="border-b border-current font-medium">
        {words}
      </a>
    );
  const returnable = offer !== null && (
    <>
      {t(
        offer.lines.some(({ reasons }) => reasons.includes("changed_mind"))
          ? "returns.note"
          : "returns.noteWrong",
        {
          until: formatDay(offer.until, locale),
          faultyUntil: formatDay(offer.faultyUntil, locale),
        },
      )}{" "}
      <Link href={returnPath} className="border-b border-current font-medium">
        {t("returns.ask")}
      </Link>
      <span className="mt-1.5 block">
        {t.rich("returns.else", {
          wa,
          policy: (words) => (
            <Link href={paths.returns} className="border-b border-current font-medium">
              {words}
            </Link>
          ),
        })}
      </span>
    </>
  );
  const note =
    order.status === "delivered"
      ? returnable || t.rich("deliveredNote", { wa })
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
