// A payment request with its order and its attempts to pay (feature 004, data-model.md D31), as its
// pay page, Paymob's notices and the inquiry job read it.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, PaymentSessionStatus } from "@medusajs/framework/utils";
import type { RequestStatus } from "../../lib/payment-requests";
import { type Attempt, attemptOf } from "../../modules/paymob/attempt";
import type { SessionRecord } from "../pay-online/hold";

export interface RequestSession extends SessionRecord {
  /** The payment Paymob confirmed on it, once there is one. */
  payment?: { id: string } | null;
}

export interface RequestToPay {
  id: string;
  amount: number;
  status: RequestStatus;
  expires_at: string | Date;
  key_hash: string;
  order: { id: string };
  payment_collection: { id: string; payment_sessions: RequestSession[] };
}

/** The request, or null when there is none. */
export async function readRequest(
  container: MedusaContainer,
  id: string,
): Promise<RequestToPay | null> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "payment_request",
    fields: [
      "id",
      "amount",
      "status",
      "expires_at",
      "key_hash",
      "order.id",
      "payment_collection.id",
      "payment_collection.payment_sessions.id",
      "payment_collection.payment_sessions.provider_id",
      "payment_collection.payment_sessions.status",
      "payment_collection.payment_sessions.amount",
      "payment_collection.payment_sessions.data",
      "payment_collection.payment_sessions.payment.id",
    ],
    filters: { id },
  });
  return (data as unknown as RequestToPay[])[0] ?? null;
}

/** The attempt Paymob has not answered yet, or null. */
export const unanswered = (request: RequestToPay): RequestSession | null =>
  request.payment_collection.payment_sessions.find(
    (session) => session.status === PaymentSessionStatus.PENDING,
  ) ?? null;

/** Whether Paymob's page for an attempt is still open. Its session was made with the attempt. */
export const pageOpen = (session: RequestSession, now = Date.now()): boolean =>
  Date.parse((attemptOf(session.data) as Attempt).expires_at) > now;
