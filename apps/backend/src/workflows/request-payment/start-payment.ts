// "Pay" on a payment request's page (feature 004, FR-008, research R2, R9): an attempt at Paymob for
// the request's amount, on the request's own payment collection; the same one while its page is
// open, so two tabs pay once; one whose page has closed is over. The route asks Paymob about that
// one first, then runs this under the order's lock, the request still waiting.
import type { MedusaContainer } from "@medusajs/framework/types";
import { payLink } from "../../lib/payment-requests";
import { paymobNow } from "../../lib/paymob-now";
import type { OrderRecord } from "../../lib/order-view";
import { PaymobUnavailable } from "../../modules/paymob/client";
import { billingOf, type HeldPayment, makeAttempt } from "../pay-online/hold";
import { endOverdue } from "./confirm";
import { pageOpen, type RequestToPay, unanswered } from "./read";

/** Paymob's page for the request, and until when it is open. `PaymobUnavailable` when it is not. */
export async function startRequestPayment(
  container: MedusaContainer,
  request: RequestToPay,
  order: OrderRecord,
): Promise<Pick<HeldPayment, "paymobUrl" | "until">> {
  const paymob = paymobNow();
  if (paymob === null) throw new PaymobUnavailable("Paying online is off");
  const open = unanswered(request.payment_collection.payment_sessions).find((a) => pageOpen(a));
  if (open !== undefined) {
    return { paymobUrl: paymob.client.checkoutUrl(open.client_secret), until: open.expires_at };
  }
  await endOverdue(container, request.payment_collection.payment_sessions);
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
