// A payment the team asked for, on the order's page under its status (feature 004, US5;
// docs/homepage-design.md "Asking for a payment", Adel's pick 5 A, 25 Dec 2026): how much and why,
// until when, and "Pay now" to the payment's page. Gone once it is paid or its link ended.
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import type { OrderView } from "@/lib/checkout/schema";
import { reviewDate } from "@/lib/dates";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";

export function AskedPayment({
  request,
}: {
  request: NonNullable<OrderView["payment"]["request"]>;
}) {
  const t = useTranslations("order.request");
  const locale = useLocale();
  return (
    <section
      aria-label={t("label")}
      className="mt-[22px] flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-s-2 border-ink bg-paper2 px-[22px] py-[18px] text-[15px]"
    >
      <div>
        <p className="font-medium">
          {t("please", { amount: formatPrice(request.amount, locale) })}
        </p>
        <p className="mt-0.5 text-[14px]">
          {t("until", { date: reviewDate(request.until, locale) })}
        </p>
      </div>
      <Link href={paths.pay(request.id, request.key)} className="bg-ink px-7 py-3 text-paper">
        {t("payNow")}
      </Link>
    </section>
  );
}
