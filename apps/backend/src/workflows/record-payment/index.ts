// A payment the team took by hand, recorded on the "Casamia order" panel (feature 004 phase 2,
// FR-013, FR-014, data-model.md D30, research R8): a payment collection of its own on the order,
// with one Medusa payment captured at once by the team member, and its way, day and note in the
// collection's metadata. Once the order is paid in full, 003's cash-on-delivery authorization is
// cancelled, so Medusa has nothing left to capture. The customer gets "Payment received", except
// for the cash collected while marking delivered: "Order delivered" says it is paid (research R12).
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

/** Emitted when the team recorded a payment the customer is told about (contracts/emails.md). */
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
export const settleCashOnDeliveryStep = createStep(
  "settle-cash-on-delivery",
  async (orderId: string, { container }) => {
    const { order, total } = await readOrderPayments(container, orderId);
    const ids = moneyOf(order, total).stillToPay === 0 ? cashToCollect(order) : [];
    const payments = container.resolve(Modules.PAYMENT);
    for (const id of ids) await payments.cancelPayment(id);
    return new StepResponse(ids);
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
          metadata: { recorded: { way: input.way, paid_on: input.paid_on, note: input.note } },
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
    markPaymentCollectionAsPaid.runAsStep({
      input: transform({ input, collectionId }, ({ input, collectionId }) => ({
        payment_collection_id: collectionId,
        order_id: input.order_id,
        captured_by: input.recorded_by,
      })),
    });
    settleCashOnDeliveryStep(input.order_id);
    when("tell-the-customer", { input }, ({ input }) => input.notify).then(() => {
      emitEventStep({
        eventName: PAYMENT_RECEIVED,
        data: transform({ input, collectionId }, ({ input, collectionId }) => ({
          id: input.order_id,
          collection_id: collectionId,
        })),
      });
    });
    return new WorkflowResponse(collectionId);
  },
);
