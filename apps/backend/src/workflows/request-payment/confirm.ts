// Paymob's answer about a requested payment (feature 004, FR-010 to FR-012, contracts/paymob.md
// "Handle once"), under the order's lock: paid, it is recorded on the order and the request is paid,
// even through a link that ended or was replaced meanwhile; declined, that attempt is over and the
// customer may try again.
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import { underOrderLock } from "../../lib/order-lock";
import { closeWaiting, requestService } from "../../lib/payment-requests";
import { attemptOf, type PaidAttempt } from "../../modules/paymob/attempt";
import { recordOnOrder } from "../pay-online/confirm";
import { cancelAttempt, type SessionRecord } from "../pay-online/hold";
import { PAYMENT_RECEIVED, settleCashOnDelivery } from "../record-payment";
import { cutOff, overdue, readRequest, type RequestSession, type RequestToPay } from "./read";

/**
 * Records the payment once, however many times Paymob says it: false when it already was. Every
 * step can be done again, and "paid" is written last: when the database or the server stops half
 * way, Paymob's next notice, the customer's page or the job does what is left (`finishRecording`).
 * An email about a payment goes once, however often its event is sent.
 */
export async function requestPaid(
  container: MedusaContainer,
  request: RequestToPay,
  sessionId: string,
  paid: PaidAttempt,
): Promise<boolean> {
  const orderId = request.order.id;
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [Modules.ORDER]: { order_id: orderId },
    [Modules.PAYMENT]: { payment_collection_id: request.payment_collection.id },
  });
  const { paymentId, already } = await recordOnOrder(container, {
    order_id: orderId,
    collection_id: request.payment_collection.id,
    session_id: sessionId,
    paid,
  });
  const stillToPay = await settleCashOnDelivery(container, orderId);
  await closeWaiting(
    container,
    orderId,
    "ended",
    (waiting) => waiting.id !== request.id && waiting.amount > stillToPay,
  );
  await container.resolve(Modules.EVENT_BUS).emit({
    name: PAYMENT_RECEIVED,
    data: { id: orderId, payment_id: paymentId },
  });
  await requestService(container).updatePaymentRequests({ id: request.id, status: "paid" });
  return !already;
}

/** Does what is left of recording a payment that was cut off, if one was. */
export async function finishRecording(
  container: MedusaContainer,
  request: RequestToPay,
): Promise<void> {
  if (cutOff(request) === null) return;
  await underOrderLock(container, request.order.id, async () => {
    // Read again under the lock: it may only have been on its way.
    const now = (await readRequest(container, request.id)) as RequestToPay;
    const session = cutOff(now);
    if (session === null) return;
    await requestPaid(container, now, session.id, attemptOf(session.data) as PaidAttempt);
  });
}

/** An attempt declined is over: false when it already was. */
export async function requestAttemptOver(
  container: MedusaContainer,
  session: RequestSession,
): Promise<boolean> {
  if (session.status !== PaymentSessionStatus.PENDING) return false;
  await cancelAttempt(container, session);
  return true;
}

/** Ends the attempts nobody can pay on any more. The caller holds the order's or bag's lock. */
export async function endOverdue(
  container: MedusaContainer,
  sessions: readonly SessionRecord[],
): Promise<void> {
  for (const session of overdue(sessions)) await cancelAttempt(container, session);
}
