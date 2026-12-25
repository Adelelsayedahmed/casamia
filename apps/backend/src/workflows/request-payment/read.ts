// A payment request with its order and its attempts to pay (feature 004, data-model.md D31), as its
// pay page, Paymob's notices and the inquiry job read it.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, PaymentSessionStatus } from "@medusajs/framework/utils";
import { ASK_AFTER_MS, attemptStart } from "../../lib/payment-hold";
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

/** Whether Paymob's page for an attempt is still open. */
export const pageOpen = (attempt: Attempt, now = Date.now()): boolean =>
  Date.parse(attempt.expires_at) > now;

const pending = (session: SessionRecord) => session.status === PaymentSessionStatus.PENDING;

/**
 * The attempts Paymob has not answered yet, the latest first. A session is made before Paymob is
 * asked for its page, so one without an attempt has no page anybody could pay on: Paymob is being
 * asked now, or the server stopped while it was.
 */
export const unanswered = (sessions: readonly SessionRecord[]): Attempt[] =>
  sessions
    .filter(pending)
    .flatMap((session) => attemptOf(session.data) ?? [])
    .sort((a, b) => Date.parse(b.expires_at) - Date.parse(a.expires_at));

/**
 * The attempts to ask Paymob about when the shopper is back from its page (research R7): the ones it
 * has not answered for 20 seconds. With none waiting, one declined whose page is still open: Paymob
 * lets the shopper try again there, and its notice may come after them.
 */
export function askedOnReturn(sessions: readonly SessionRecord[]): Attempt[] {
  const waiting = unanswered(sessions);
  return waiting.length > 0
    ? waiting.filter((attempt) => Date.now() - attemptStart(attempt.expires_at) >= ASK_AFTER_MS)
    : sessions
        .filter((session) => session.status === PaymentSessionStatus.CANCELED)
        .flatMap((session) => attemptOf(session.data) ?? [])
        .filter((attempt) => pageOpen(attempt));
}

/**
 * The sessions waiting for Paymob that can't be paid on any more: their page has closed, or they
 * never had one. Read under the order's or the bag's lock, as Paymob is asked for a page under it.
 */
export const overdue = (sessions: readonly SessionRecord[]): SessionRecord[] =>
  sessions.filter((session) => {
    const attempt = attemptOf(session.data);
    return pending(session) && (attempt === null || !pageOpen(attempt));
  });

/** A session Paymob's payment is on, while its request does not say paid: recording it was cut off. */
export const cutOff = (request: RequestToPay): RequestSession | null =>
  request.status === "paid"
    ? null
    : (request.payment_collection.payment_sessions.find((session) => session.payment) ?? null);
