// The page of a payment the team asked for (feature 004, US2, FR-008; docs/homepage-design.md
// "Asking for a payment", Adel's pick 4 A, 25 Dec 2026), quiet and centred: who pays, how much, how,
// what is left for delivery and until when the link works. Paid, it thanks them; ended or replaced,
// it says so with the way on. What was ordered is never here; "View your order" leads to it.
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useWayName } from "@/components/checkout/useWayName";
import { Link } from "@/components/ui/Link";
import { reviewDate } from "@/lib/dates";
import { formatPrice } from "@/lib/format/price";
import type { PayPage } from "@/lib/pay/schema";
import { paths } from "@/lib/routes";
import { whatsAppHref } from "@/lib/whatsapp";
import { PayButton } from "./PayButton";

interface Props {
  page: PayPage;
  /** The link's route, `/api/pay/{id}/{key}`. */
  path: string;
  /** Paymob sent the customer back without a payment (`?payment=failed`). */
  failed: boolean;
  /** The shop's WhatsApp number; "" when it has none, and the words stay without a link. */
  whatsApp: string;
}

const LINK = "border-b border-current pb-px";

export function PayRequest({ page, path, failed, whatsApp }: Props) {
  const t = useTranslations("pay");
  const locale = useLocale();
  const wayName = useWayName();
  const { name, status } = page;
  const amount = formatPrice(page.amount, locale);
  const wa = (words: ReactNode) =>
    whatsApp === "" ? (
      words
    ) : (
      <a
        href={whatsAppHref(whatsApp, t("whatsAppText", { number: page.orderNumber }))}
        className={LINK}
      >
        {words}
      </a>
    );
  const viewOrder = (
    <p className="mt-6">
      <Link href={paths.order(page.orderPage.id, page.orderPage.key)} className={LINK}>
        {t("view")}
      </Link>
    </p>
  );
  const title = (text: string) => (
    <h1 className="font-serif text-[34px] leading-[1.1] font-light [overflow-wrap:anywhere] desktop:text-[40px]">
      {text}
    </h1>
  );

  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-12 pb-20 desktop:px-gutter desktop:pt-20 desktop:pb-[120px]">
      <div className="mx-auto max-w-[520px] text-center text-[15px]">
        {status === "waiting" ? (
          <>
            {title(t("title", { number: page.orderNumber }))}
            <p className="mt-3.5 [overflow-wrap:anywhere]">{t("hello", { name })}</p>
            <p className="my-6 font-serif text-[48px] leading-none font-light desktop:text-[56px]">
              {amount}
            </p>
            {page.ways.length === 0 ? (
              <p className="bg-paper2 px-[18px] py-3.5 text-[14.5px]">{t("off")}</p>
            ) : (
              <>
                <PayButton path={path} label={t("pay", { amount })} failed={failed} />
                <p className="mt-3.5 text-mute">{t("secure")}</p>
                <ul className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                  {page.ways.map((way) => (
                    <li key={way} className="border border-line px-2 py-0.5 text-[12.5px]">
                      {wayName(way)}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-6">
              {page.rest === 0
                ? t("nothingLeft")
                : t("rest", { rest: formatPrice(page.rest, locale) })}
            </p>
            <p className="mt-2 text-mute">{t("until", { date: reviewDate(page.until, locale) })}</p>
            <p className="mt-6">{t.rich("ask", { wa })}</p>
            {viewOrder}
          </>
        ) : status === "paid" ? (
          <>
            {title(t("thanks", { name }))}
            <p className="mt-3.5">{t("paid", { amount })}</p>
            {viewOrder}
          </>
        ) : (
          <>
            {title(t(`${status}.title`))}
            <p className="mt-3.5">
              {status === "ended" ? t.rich("ended.text", { wa }) : t("replaced.text")}
            </p>
            {viewOrder}
          </>
        )}
      </div>
    </div>
  );
}
