// How a payment came in, in the customer's language: "Card ending 4242" for one paid online, "Cash
// at the showroom" for one the team recorded (feature 004); and how a refund goes back: "To your
// card ending 4242", "By bank transfer" (phase 4). Every word is in messages/*.json.
import type { OrderPaymentLine } from "../lib/order-payments";
import type { OrderRefundLine } from "../lib/order-refunds";
import { customerText, type Locale } from "./format";

type Online = NonNullable<OrderPaymentLine["online"]>;

/** How Paymob took the money: "Card ending 4242", or the way's name. */
export function onlineWayText(locale: Locale, online: Online): string {
  const t = customerText(locale);
  return online.method === "card" && online.cardLast4 !== null
    ? t("orderPlaced.wayCardEnding", { last4: online.cardLast4 })
    : t(`orderPlaced.way_${online.method}`);
}

/** Any payment on an order. */
export const wayText = (
  locale: Locale,
  { way, online }: Pick<OrderPaymentLine, "way" | "online">,
): string =>
  online === null ? customerText(locale)(`ways.${way}`) : onlineWayText(locale, online);

/** How a refund goes back to the customer. */
export function refundWayText(
  locale: Locale,
  { way, online }: Pick<OrderRefundLine, "way" | "online">,
): string {
  const t = customerText(locale);
  if (online === null) return t(`refundWays.${way}`);
  return online.method === "card" && online.cardLast4 !== null
    ? t("refundWays.cardEnding", { last4: online.cardLast4 })
    : t(`refundWays.${online.method}`);
}
