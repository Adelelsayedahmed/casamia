// An order's private page (feature 003, FR-017, FR-024, FR-025; docs/homepage-design.md "Checkout
// and the order page", question 3 A, and "Following an order", questions 1 B and 2 B). Just
// placed, a thank-you band opens it with the order's number, the email the details went to and
// what happens next. Then the order: its number, its status line and note, the delivery address,
// contact and payment, "Ask to cancel" while it can be asked, and beside them the pieces with
// their amounts; once delivered, each piece's "Write a review" ("Newsletter and reviews", question
// 5 A), and the returns asked for (feature 005, FR-037).
import { useLocale, useTranslations } from "next-intl";
import { OrderSummary } from "@/components/checkout/OrderSummary";
import { Link } from "@/components/ui/Link";
import { shownName } from "@/lib/checkout/shown-name";
import type { OrderView as Order } from "@/lib/checkout/schema";
import { formatMobile } from "@casamia/phone";
import { AskedPayment } from "./AskedPayment";
import { AskToCancel } from "./AskToCancel";
import { OrderPayment } from "./OrderPayment";
import { OrderReturns } from "./OrderReturns";
import { OrderStatus } from "./OrderStatus";
import { ReviewForm } from "./ReviewForm";

interface Props {
  order: Order;
  /** Opened right after placing (`?placed=1`): the thank-you and what happens next. */
  placed: boolean;
  /** The governorate's name in the page's language. */
  governorate: string;
  /** The shop's WhatsApp number, for the notes; "" when it has none. */
  whatsApp: string;
  /** The storefront's route for asking to cancel this order. */
  askPath: string;
  /** The storefront's route for this order's reviews. */
  reviewPath: string;
  /** Its "Ask to return" page. */
  returnPath: string;
  /** The piece whose review window opens with the page (`?review=`, from the email). */
  reviewing?: string | undefined;
  /** In the account: the way back to its orders. */
  back?: { href: string; label: string };
}

// A number reads left to right inside an Arabic line too (Unicode isolates).
const ltr = (text: string) => `\u2066${text}\u2069`;

export function OrderView({
  order,
  placed,
  governorate,
  whatsApp,
  askPath,
  reviewPath,
  returnPath,
  reviewing,
  back,
}: Props) {
  const t = useTranslations("order");
  const checkout = useTranslations("checkout");
  const locale = useLocale();
  const mobile = ltr(formatMobile(order.contact.mobile));
  const made = order.lines.filter((line) => line.madeToOrder);
  const names = [...new Set(made.map((line) => line.title))];
  const pieces = {
    names: new Intl.ListFormat(locale, { type: "conjunction" }).format(names),
    count: names.length,
  };
  // The weeks are said only when they are known of every one of them.
  const weeks = made.flatMap(({ leadTimeWeeks }) => leadTimeWeeks ?? []);
  const ready = order.steps.some(({ key, state }) => key === "ready" && state === "now");
  const { address } = order;
  const street = [
    address.street,
    t("building", { building: address.building }),
    ...(address.floor === null ? [] : [t("floor", { floor: address.floor })]),
    ...(address.apartment === null ? [] : [t("apartment", { apartment: address.apartment })]),
  ].join(t("comma"));
  const Heading = placed ? "h2" : "h1";
  const reviewName = shownName(order.contact.name);
  const firstReviewing = order.lines.findIndex(
    (line) => line.productId === reviewing && line.review === "can_write",
  );
  // "anywhere", not "break-word": a word longer than the screen (a long name or street) must also
  // let the grid's column narrow, or the page scrolls sideways on phones.
  const block = "text-[14.5px] [overflow-wrap:anywhere]";
  const blockTitle = "mb-1.5 font-serif text-[21px] leading-[1.15] font-normal";

  return (
    <>
      {placed && (
        <section className="bg-paper2">
          <div className="mx-auto max-w-content px-gutter-mobile pt-12 pb-11 desktop:px-gutter desktop:pt-16 desktop:pb-14">
            <h1 className="font-serif text-[40px] leading-none font-light [overflow-wrap:anywhere] desktop:text-[56px]">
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
                  : weeks.length < made.length
                    ? t("madeSoon", pieces)
                    : t("made", { ...pieces, weeks: Math.max(...weeks) }),
                order.payment.stillToPay === 0 ? t("callPaid", { mobile }) : t("call", { mobile }),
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
        {back !== undefined && (
          <Link
            href={back.href}
            className="mb-[18px] inline-block border-b border-current pb-px text-[13.5px]"
          >
            {back.label}
          </Link>
        )}
        <div className="grid items-start gap-9 desktop:grid-cols-[minmax(0,1fr)_420px] desktop:gap-20">
          <div>
            <Heading className="font-serif text-[34px] leading-[1.1] font-light desktop:text-[40px]">
              {t("number", { number: order.number })}
            </Heading>
            <OrderStatus order={order} whatsApp={whatsApp} returnPath={returnPath} />
            {order.payment.request !== null && <AskedPayment request={order.payment.request} />}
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
              <OrderPayment
                payment={order.payment}
                cancelled={order.status === "cancelled"}
                className={block}
                titleClassName={blockTitle}
              />
            </div>
            {order.returns.requests.length > 0 && (
              <OrderReturns requests={order.returns.requests} lines={order.lines} />
            )}
            {order.status === "placed" && order.cancelRequest?.status !== "waiting" && (
              <AskToCancel path={askPath} />
            )}
          </div>
          <aside>
            <OrderSummary
              lines={order.lines.map((line, index) => ({
                ...line,
                key: String(index),
                after:
                  line.review === null ? undefined : (
                    <ReviewForm
                      path={reviewPath}
                      productId={line.productId}
                      piece={line.title}
                      name={reviewName}
                      written={line.review === "written"}
                      // The same piece in two sizes opens one window.
                      open={index === firstReviewing}
                    />
                  ),
              }))}
              // Without the weeks: they were counted from the day it was placed.
              together={
                order.together === null ? null : checkout(ready ? "togetherReady" : "together")
              }
              pieces={order.pieces}
              coupon={order.coupon}
              deliveryFee={order.deliveryFee}
              deliveryWaived={order.deliveryWaived}
              total={order.total}
              vat={order.vat}
            />
          </aside>
        </div>
      </div>
    </>
  );
}
