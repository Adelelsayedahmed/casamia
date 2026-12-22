// An order's private page (feature 003, FR-017, FR-025; docs/homepage-design.md "Checkout and the
// order page", question 3 A). Just placed, a thank-you band opens it with the order's number, the
// email the details went to and what happens next. Then the order: its number, status and day,
// the delivery address, contact and payment, and beside them the pieces with their amounts.
import { useLocale, useTranslations } from "next-intl";
import { OrderSummary } from "@/components/checkout/OrderSummary";
import { formatPrice } from "@/lib/format/price";
import type { OrderView as Order } from "@/lib/checkout/schema";
import { reviewDate } from "@/lib/dates";
import { formatMobile } from "@casamia/phone";

interface Props {
  order: Order;
  /** Opened right after placing (`?placed=1`): the thank-you and what happens next. */
  placed: boolean;
  /** The governorate's name in the page's language. */
  governorate: string;
}

// A number reads left to right inside an Arabic line too (Unicode isolates).
const ltr = (text: string) => `\u2066${text}\u2069`;

export function OrderView({ order, placed, governorate }: Props) {
  const t = useTranslations("order");
  const locale = useLocale();
  const mobile = ltr(formatMobile(order.contact.mobile));
  const made = order.lines.filter((line) => line.leadTimeWeeks !== null);
  const names = [...new Set(made.map((line) => line.title))];
  const { address } = order;
  const street = [
    address.street,
    t("building", { building: address.building }),
    ...(address.floor === null ? [] : [t("floor", { floor: address.floor })]),
    ...(address.apartment === null ? [] : [t("apartment", { apartment: address.apartment })]),
  ].join(t("comma"));
  const Heading = placed ? "h2" : "h1";
  const block = "text-[14.5px] break-words";
  const blockTitle = "mb-1.5 font-serif text-[21px] leading-[1.15] font-normal";

  return (
    <>
      {placed && (
        <section className="bg-paper2">
          <div className="mx-auto max-w-content px-gutter-mobile pt-12 pb-11 desktop:px-gutter desktop:pt-16 desktop:pb-14">
            <h1 className="font-serif text-[40px] leading-none font-light desktop:text-[56px]">
              {t("thanks", { name: order.contact.name.trim().split(/\s+/)[0] as string })}
            </h1>
            <p className="mt-3 text-[17px] break-words">
              {t("lead", { number: order.number, email: order.contact.email })}
            </p>
            <h2 className="sr-only">{t("nextTitle")}</h2>
            <ul className="mt-[34px] grid gap-[30px] desktop:grid-cols-3">
              {[
                made.length === 0
                  ? t("prepared")
                  : t("made", {
                      names: new Intl.ListFormat(locale, { type: "conjunction" }).format(names),
                      count: names.length,
                      weeks: Math.max(...made.map((line) => line.leadTimeWeeks as number)),
                    }),
                t("call", { mobile }),
                t("keep"),
              ].map((text) => (
                <li key={text} className="border-t border-ink pt-3 text-[14.5px]">
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <div className="mx-auto max-w-content px-gutter-mobile pt-12 pb-20 desktop:px-gutter desktop:pt-14 desktop:pb-[120px]">
        <div className="grid items-start gap-9 desktop:grid-cols-[minmax(0,1fr)_420px] desktop:gap-20">
          <div>
            <Heading className="font-serif text-[34px] leading-[1.1] font-light desktop:text-[40px]">
              {t("number", { number: order.number })}
              <span className="ms-2.5 inline-block border border-ink px-2.5 align-[6px] font-sans text-[13px] leading-[1.5] font-normal">
                {t("placed")}
              </span>
            </Heading>
            <p className="mt-2 text-[14px]">
              {t("placedOn", { date: reviewDate(order.placedAt, locale) })}
            </p>
            <div className="mt-[26px] grid gap-x-10 gap-y-[26px] desktop:grid-cols-2">
              <div className={block}>
                <h3 className={blockTitle}>{t("address")}</h3>
                <p>{street}</p>
                <p>{[address.city, governorate].join(t("comma"))}</p>
                {address.landmark !== null && <p>{address.landmark}</p>}
              </div>
              <div className={block}>
                <h3 className={blockTitle}>{t("contact")}</h3>
                <p>{order.contact.name}</p>
                <p>{mobile}</p>
                <p>{order.contact.email}</p>
              </div>
              <div className={block}>
                <h3 className={blockTitle}>{t("payment")}</h3>
                <p>{t("cod")}</p>
                <p>{t("toPay", { total: formatPrice(order.payment.toPay, locale) })}</p>
              </div>
            </div>
          </div>
          <aside>
            <OrderSummary
              lines={order.lines.map((line, index) => ({ ...line, key: String(index) }))}
              pieces={order.pieces}
              deliveryFee={order.deliveryFee}
              total={order.total}
              vat={order.vat}
            />
          </aside>
        </div>
      </div>
    </>
  );
}
