// "Pay" on a payment request's page (feature 004, FR-008, research R2, R9): an attempt at Paymob for
// the request's amount, on the request's own payment collection; the same one while its page is
// open, so two tabs pay once. The route runs it under the order's lock, the request still waiting.
import type { MedusaContainer } from "@medusajs/framework/types";
import { payLink } from "../../lib/payment-requests";
import { paymobNow } from "../../lib/paymob-now";
import type { OrderRecord } from "../../lib/order-view";
import { type Attempt, attemptOf } from "../../modules/paymob/attempt";
import { billingOf, type HeldPayment, makeAttempt } from "../pay-online/hold";
import { pageOpen, type RequestToPay, unanswered } from "./read";

/** Paymob's page for the request, and until when it is open. `PaymobUnavailable` when it is not. */
export async function startRequestPayment(
  container: MedusaContainer,
  request: RequestToPay,
  order: OrderRecord,
): Promise<Pick<HeldPayment, "paymobUrl" | "until">> {
  const paymob = paymobNow();
  const session = unanswered(request);
  if (paymob !== null && session !== null && pageOpen(session)) {
    const attempt = attemptOf(session.data) as Attempt;
    return {
      paymobUrl: paymob.client.checkoutUrl(attempt.client_secret),
      until: attempt.expires_at,
    };
  }
  const { locale } = order.metadata as { locale: "en" | "ar" };
  const { paymobUrl, until } = await makeAttempt(container, {
    collection_id: request.payment_collection.id,
    amount: request.amount,
    item: `Payment for order ${String(order.display_id)}`,
    billing: billingOf(order),
    redirectionUrl: `${payLink(container, request.id, locale)}/done`,
  });
  return { paymobUrl, until };
}
