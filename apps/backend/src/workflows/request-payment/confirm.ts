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
import { closeWaiting, requestService } from "../../lib/payment-requests";
import { attemptOf, isPaid, type PaidAttempt } from "../../modules/paymob/attempt";
import { recordOnOrder } from "../pay-online/confirm";
import { cancelAttempt } from "../pay-online/hold";
import { PAYMENT_RECEIVED, settleCashOnDelivery } from "../record-payment";
import type { RequestSession, RequestToPay } from "./read";

/** Records the payment once, however many times Paymob says it: false when it already was. */
export async function requestPaid(
  container: MedusaContainer,
  request: RequestToPay,
  session: RequestSession,
  paid: PaidAttempt,
): Promise<boolean> {
  const known = request.payment_collection.payment_sessions.some((s) => {
    const attempt = attemptOf(s.data);
    return Boolean(s.payment) && isPaid(attempt) && attempt.transaction_id === paid.transaction_id;
  });
  if (known) return false;
  const orderId = request.order.id;
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [Modules.ORDER]: { order_id: orderId },
    [Modules.PAYMENT]: { payment_collection_id: request.payment_collection.id },
  });
  const paymentId = await recordOnOrder(container, {
    order_id: orderId,
    collection_id: request.payment_collection.id,
    session: { id: session.id, amount: session.amount, hasPayment: Boolean(session.payment) },
    paid,
  });
  await requestService(container).updatePaymentRequests({ id: request.id, status: "paid" });
  const stillToPay = await settleCashOnDelivery(container, orderId);
  await closeWaiting(container, orderId, "ended", (waiting) => waiting.amount > stillToPay);
  await container.resolve(Modules.EVENT_BUS).emit({
    name: PAYMENT_RECEIVED,
    data: { id: orderId, payment_id: paymentId },
  });
  return true;
}

/** An attempt declined, or whose page closed unpaid, is over: false when it already was. */
export async function requestAttemptOver(
  container: MedusaContainer,
  session: RequestSession,
): Promise<boolean> {
  if (session.status !== PaymentSessionStatus.PENDING) return false;
  await cancelAttempt(container, session);
  return true;
}
