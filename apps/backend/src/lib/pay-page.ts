// The page a payment request's link opens (feature 004, contracts/store-api.md "Payment requests",
// Adel's pick A, 25 Dec 2026): who is asked, how much, until when, and what is left for delivery;
// what was ordered is on the order's own page, which "View your order" opens.
import type { MedusaRequest } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { firstName } from "../emails/format";
import type { PaymobMethod } from "../modules/paymob/settings";
import { readRequest, type RequestToPay } from "../workflows/request-payment/read";
import { lastDayOf } from "./ask-settings";
import { keyMatches, pageKeyFor } from "./order-key";
import { moneyOf } from "./order-payments";
import { localeOf, type OrderRecord, orderTotals, readOrder } from "./order-view";
import { type RequestStatus, secretOf, statusNow } from "./payment-requests";
import { paymobNow } from "./paymob-now";

export interface PayPage {
  orderNumber: number;
  /** The order's own page, "View your order". */
  orderPage: { id: string; key: string };
  /** The customer's first name. */
  name: string;
  amount: number;
  /** What is left to pay on delivery once this is paid. */
  rest: number;
  /** The last day the link works, YYYY-MM-DD. */
  until: string;
  locale: "en" | "ar";
  status: RequestStatus;
  /** The ways Paymob's page offers; none when paying online is off. */
  ways: PaymobMethod[];
}

/** The request this link opens; null for a wrong id and a wrong key alike. */
export async function requestOf(
  req: Pick<MedusaRequest, "params" | "scope">,
): Promise<RequestToPay | null> {
  const request = await readRequest(req.scope, req.params.id as string);
  return request !== null && keyMatches(req.params.key as string, request.key_hash)
    ? request
    : null;
}

export async function payPage(container: MedusaContainer, request: RequestToPay): Promise<PayPage> {
  // Requests are removed with their order, so it is there.
  const order = (await readOrder(container, request.order.id)) as OrderRecord;
  const { stillToPay, cancelled } = moneyOf(order, orderTotals(order).total);
  const now = statusNow(request);
  // Cancelling an order, or an edit that leaves less to pay than was asked for, ends its request a
  // moment later: until then it may still say it waits.
  const over = cancelled || request.amount > stillToPay;
  const status = over && now === "waiting" ? "ended" : now;
  return {
    orderNumber: order.display_id,
    orderPage: { id: order.id, key: pageKeyFor(order.id, secretOf(container)) },
    name: firstName(order.shipping_address.first_name as string),
    amount: request.amount,
    rest: status === "waiting" ? stillToPay - request.amount : stillToPay,
    until: lastDayOf(request.expires_at),
    locale: localeOf(order),
    status,
    ways: paymobNow()?.settings.integrations.map(({ method }) => method) ?? [],
  };
}
