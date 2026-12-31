// A payment the team took by hand, recorded on the "Casamia order" panel (feature 004 phase 2,
// FR-013, FR-014, data-model.md D30, research R8): a payment collection of its own on the order,
// with one Medusa payment captured at once by the team member, and its way, day and note in the
// collection's metadata. Once the order is paid in full, 003's cash-on-delivery authorization is
// cancelled, so Medusa has nothing left to capture. The customer gets "Payment received", except
// for the cash collected while marking delivered: "Order delivered" says it is paid (research R12).
// Paying a request the team made (phase 3, D31) is one more recorded payment: the request is then
// paid and its link stops working, as does any waiting request for more than is left to pay.
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  createPaymentCollectionsStep,
  createRemoteLinkStep,
  emitEventStep,
  markPaymentCollectionAsPaid,
} from "@medusajs/medusa/core-flows";
import { cashToCollect, moneyOf, readOrderPayments, type Recorded } from "../../lib/order-payments";
import { closeWaiting } from "../../lib/payment-requests";

/** Emitted when a payment the customer is told about came in (contracts/emails.md). */
export const PAYMENT_RECEIVED = "casamia.payment.received";

export interface RecordPaymentInput extends Recorded {
  order_id: string;
  /** Whole pounds, from 1 up to what is still to pay (checked by the route, under the lock). */
  amount: number;
  /** The team member who recorded it (their user id). */
  recorded_by: string;
  /** "Payment received" to the customer: not for the cash recorded while marking delivered. */
  notify: boolean;
}

/** Paid in full: 003's cash-on-delivery authorization is cancelled (research R8). */
export async function settleCashOnDelivery(
  container: MedusaContainer,
  orderId: string,
): Promise<number> {
  const { order, total } = await readOrderPayments(container, orderId);
  const { stillToPay } = moneyOf(order, total);
  const payments = container.resolve(Modules.PAYMENT);
  for (const id of stillToPay === 0 ? cashToCollect(order) : []) await payments.cancelPayment(id);
  return stillToPay;
}

/**
 * What is left to pay moved: the cash and the payments asked for follow it. The request that was just
 * paid, if any, is told apart from those for more than is left.
 */
export async function settleOrder(
  container: MedusaContainer,
  orderId: string,
  paidRequest: string | null = null,
): Promise<void> {
  const stillToPay = await settleCashOnDelivery(container, orderId);
  await closeWaiting(container, orderId, "paid", (request) => request.id === paidRequest);
  await closeWaiting(container, orderId, "ended", (request) => request.amount > stillToPay);
}

export const settleOrderStep = createStep(
  "settle-order",
  async (
    { order_id, request_id }: { order_id: string; request_id: string | null },
    { container },
  ) => {
    await settleOrder(container, order_id, request_id);
    return new StepResponse(null);
  },
);

export const recordPaymentWorkflow = createWorkflow(
  "record-payment",
  (input: RecordPaymentInput) => {
    const collections = createPaymentCollectionsStep(
      transform({ input }, ({ input }) => [
        {
          currency_code: "egp",
          amount: input.amount,
          metadata: {
            recorded: {
              way: input.way,
              paid_on: input.paid_on,
              note: input.note,
              ...(input.request_id === undefined ? {} : { request_id: input.request_id }),
            },
          },
        },
      ]),
    );
    const collectionId = transform(
      { collections },
      ({ collections }) => (collections[0] as { id: string }).id,
    );
    createRemoteLinkStep(
      transform({ input, collectionId }, ({ input, collectionId }) => [
        {
          [Modules.ORDER]: { order_id: input.order_id },
          [Modules.PAYMENT]: { payment_collection_id: collectionId },
        },
      ]),
    );
    const payment = markPaymentCollectionAsPaid.runAsStep({
      input: transform({ input, collectionId }, ({ input, collectionId }) => ({
        payment_collection_id: collectionId,
        order_id: input.order_id,
        captured_by: input.recorded_by,
      })),
    });
    settleOrderStep(
      transform({ input }, ({ input }) => ({
        order_id: input.order_id,
        request_id: input.request_id ?? null,
      })),
    );
    when("tell-the-customer", { input }, ({ input }) => input.notify).then(() => {
      emitEventStep({
        eventName: PAYMENT_RECEIVED,
        data: transform({ input, payment }, ({ input, payment }) => ({
          id: input.order_id,
          payment_id: (payment as { id: string }).id,
        })),
      });
    });
    return new WorkflowResponse(collectionId);
  },
);
