// The payments the team asked for on an order (feature 004, FR-007 to FR-009, data-model.md D31):
// where each stands now, its link, and closing the ones that no longer wait. Without the shop's
// texts, as the workflows load it.
import type { ConfigModule, MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  PaymentCollectionStatus,
} from "@medusajs/framework/utils";
import { PAYMENT_REQUEST_MODULE } from "../modules/payment-request";
import type PaymentRequestModuleService from "../modules/payment-request/service";
import { addressesOf } from "./addresses";
import { lastDayOf } from "./ask-settings";
import { requestKeyFor } from "./request-key";

export type RequestStatus = "waiting" | "paid" | "ended" | "replaced";

/** A request as its order's records hold it. */
export interface PaymentRequestRecord {
  id: string;
  amount: number;
  status: RequestStatus;
  expires_at: string;
  created_by: string;
  created_at: string;
  payment_collection: { id: string };
}

/** The request fields of an order, for Medusa's query. */
export const REQUEST_FIELDS = [
  "payment_requests.id",
  "payment_requests.amount",
  "payment_requests.status",
  "payment_requests.expires_at",
  "payment_requests.created_by",
  "payment_requests.created_at",
  "payment_requests.payment_collection.id",
];

export const requestService = (container: MedusaContainer) =>
  container.resolve<PaymentRequestModuleService>(PAYMENT_REQUEST_MODULE);

/** Where a request stands now: one past its end has ended, even before the job marks it. */
export const statusNow = (
  { status, expires_at }: { status: RequestStatus; expires_at: string | Date },
  now = Date.now(),
): RequestStatus =>
  status === "waiting" && new Date(expires_at).getTime() <= now ? "ended" : status;

/** The order's latest request, or null. */
export const latestPaymentRequest = (
  requests: readonly PaymentRequestRecord[],
): PaymentRequestRecord | null =>
  [...requests].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  )[0] ?? null;

/** The request whose link works now, or null (at most one waits on an order). */
export const openRequest = (
  requests: readonly PaymentRequestRecord[],
): PaymentRequestRecord | null =>
  requests.find((request) => statusNow(request) === "waiting") ?? null;

/**
 * What was asked for and is not paid yet (feature 005, FR-004), or null: the request still waits, or
 * its link ended with nothing paid on the order at all.
 */
export function unpaidRequest(
  requests: readonly PaymentRequestRecord[],
  { net, stillToPay }: { net: number; stillToPay: number },
): number | null {
  const latest = latestPaymentRequest(requests);
  if (latest === null || stillToPay === 0) return null;
  const status = statusNow(latest);
  return status === "waiting" || (status === "ended" && net === 0) ? latest.amount : null;
}

/** The server's secret, which every private link's key is made with. */
export const secretOf = (container: MedusaContainer): string =>
  container.resolve<ConfigModule>(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig.http
    .cookieSecret as string;

/** The request's page on the shop, in the order's language. */
export const payLink = (
  container: MedusaContainer,
  requestId: string,
  locale: "en" | "ar",
): string =>
  `${addressesOf(container).shop}/${locale}/pay/${requestId}/${requestKeyFor(requestId, secretOf(container))}`;

/** What the order's page needs to show the request and open its pay page. */
export interface OpenRequestView {
  id: string;
  key: string;
  amount: number;
  /** The last day its link works, YYYY-MM-DD. */
  until: string;
}

export function openRequestView(
  container: MedusaContainer,
  requests: readonly PaymentRequestRecord[],
): OpenRequestView | null {
  const request = openRequest(requests);
  return request === null
    ? null
    : {
        id: request.id,
        key: requestKeyFor(request.id, secretOf(container)),
        amount: request.amount,
        until: lastDayOf(request.expires_at),
      };
}

/**
 * Closes the order's waiting requests that `which` picks: their links stop working, and their own
 * payment collections, unpaid, are cancelled in Medusa. The caller holds the order's lock.
 */
export async function closeWaiting(
  container: MedusaContainer,
  orderId: string,
  status: Exclude<RequestStatus, "waiting">,
  which: (request: PaymentRequestRecord) => boolean = () => true,
): Promise<void> {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "order", fields: ["id", ...REQUEST_FIELDS], filters: { id: orderId } });
  // The caller has checked the order.
  const [order] = data as unknown as [{ payment_requests: PaymentRequestRecord[] }];
  const closing = order.payment_requests.filter((r) => r.status === "waiting" && which(r));
  if (closing.length === 0) return;
  await requestService(container).updatePaymentRequests(closing.map(({ id }) => ({ id, status })));
  await container
    .resolve(Modules.PAYMENT)
    .updatePaymentCollections(
      { id: closing.map((r) => r.payment_collection.id) },
      { status: PaymentCollectionStatus.CANCELED },
    );
}
