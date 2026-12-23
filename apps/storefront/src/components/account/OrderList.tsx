// The account's orders (feature 003, FR-034; docs/homepage-design.md "Accounts and the wishlist",
// question 2 A): newest first, each its number (its page), the day placed, its status and its
// total. None yet: a line and a way to the shop.
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import type { OrderSummary } from "@/lib/account/schema";
import { reviewDate } from "@/lib/dates";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";
import { GHOST, PART_TITLE } from "./styles";

const DOT =
  "whitespace-nowrap text-[13px] before:me-[7px] before:inline-block before:size-[7px] before:rounded-full before:border before:align-[1px] before:content-['']";
const STATUS = {
  placed: `${DOT} before:border-ink`,
  delivered: `${DOT} before:border-ink before:bg-ink`,
  cancelled: `${DOT} text-mute before:border-mute`,
};

export function OrderList({ orders }: { orders: OrderSummary[] }) {
  const t = useTranslations("account");
  const locale = useLocale();
  return (
    <section aria-labelledby="account-orders">
      <h2 id="account-orders" className={PART_TITLE}>
        {t("yourOrders")}
      </h2>
      {orders.length === 0 ? (
        <>
          <p className="max-w-[52ch] pt-6 pb-2 text-[15px]">{t("none")}</p>
          <Link href={paths.shop} className={`${GHOST} mt-4`}>
            {t("explore")}
          </Link>
        </>
      ) : (
        <ul className="mt-5">
          {orders.map((order) => (
            <li
              key={order.id}
              className="grid grid-flow-row-dense grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3.5 gap-y-1 border-b border-line py-[18px] text-[14.5px] first:border-t desktop:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto_auto] desktop:gap-[18px]"
            >
              <Link
                href={paths.accountOrder(encodeURIComponent(order.id))}
                className="border-b border-current justify-self-start font-serif text-[20px] leading-[1.15]"
              >
                {t("orderNo", { number: order.number })}
              </Link>
              <span className="col-start-1 desktop:col-start-auto">
                {t("placedOn", { date: reviewDate(order.placedAt, locale) })}
              </span>
              <span className={STATUS[order.status]}>{t(`status.${order.status}`)}</span>
              <span className="whitespace-nowrap">{formatPrice(order.total, locale)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
