// What a payment the team asked for says of itself, the same in the email "Payment requested" and in
// the message "Send on WhatsApp" opens (feature 004, FR-008).
import type { MedusaContainer } from "@medusajs/framework/types";
import type { PaymentRequestedProps } from "../emails/payment-requested";
import { lastDayOf } from "./ask-settings";
import { orderPayment } from "./order-payments";
import { type OrderRecord, orderTotals } from "./order-view";
import { payLink, type PaymentRequestRecord } from "./payment-requests";

export function requestedProps(
  container: MedusaContainer,
  order: OrderRecord,
  request: PaymentRequestRecord,
): Omit<PaymentRequestedProps, "link"> {
  const { locale } = order.metadata as { locale: "en" | "ar" };
  const { stillToPay } = orderPayment(order, orderTotals(order).total);
  return {
    locale,
    number: order.display_id,
    name: order.shipping_address.first_name as string,
    amount: request.amount,
    // Made again later (the retry), the order may have been paid meanwhile: never below 0.
    rest: Math.max(stillToPay - request.amount, 0),
    until: lastDayOf(request.expires_at),
    payLink: payLink(container, request.id, locale),
  };
}
