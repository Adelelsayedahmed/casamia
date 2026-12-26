// Cancelling an order money was paid on (feature 004 phase 4, FR-017, FR-021, research R11): Medusa's
// own cancel, step for step, but without its refund of every payment in full, which would give back
// what the team keeps and record refunds nobody made. In its place, what is kept is written on the
// order (data-model.md D35) and the refunds the team chose are written as on their way (D32); the
// caller sends the ones through Paymob once this is done. The refunds are written once the order is
// cancelled: cut off in between, its money shows as owed back, and none is held on an order that goes
// on. When a step fails, the order, its stock, what is kept and the refunds are as before, and no
// money has moved; Medusa's own waiting payment, cancelled after them, is the one thing it does not
// put back, and nothing here reads it.
import { Modules, PaymentCollectionStatus } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  cancelOrdersStep,
  cancelPaymentStep,
  cancelValidateOrder,
  deleteReservationsByLineItemsStep,
  emitEventStep,
  updatePaymentCollectionStep,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows";
import { closeWaiting } from "../../lib/payment-requests";
import { acceptWaiting } from "../cancel-request";
import { addRefunds, dropRefunds, type NewRefund } from "../refund";
import { endedLine, recordChangesStep } from "../team-change";

export interface CancelPaidInput {
  order_id: string;
  /** The team member who cancels it (their user id). */
  canceled_by: string;
  /** The stage it was at, for its timeline (feature 005, FR-002). */
  from: string;
  /** What Casamia keeps, whole pounds from 0. */
  kept: number;
  /** What goes back, through Paymob or by bank transfer. */
  refunds: NewRefund[];
}

/** D35 `Order.metadata.cancel_kept`. Medusa merges metadata, and an empty text removes a key. */
const keepAmountStep = createStep(
  "keep-on-cancelling",
  async ({ order_id, kept }: { order_id: string; kept: number }, { container }) => {
    await container
      .resolve(Modules.ORDER)
      .updateOrders(order_id, { metadata: { cancel_kept: kept } });
    return new StepResponse(null, order_id);
  },
  // Medusa undoes a step that failed itself too, with no id: updating by no id changes every order.
  async (orderId, { container }) => {
    if (orderId === undefined) return;
    await container.resolve(Modules.ORDER).updateOrders(orderId, { metadata: { cancel_kept: "" } });
  },
);

const addRefundsStep = createStep(
  "add-refunds",
  async (input: { order_id: string; refunds: NewRefund[] }, { container }) => {
    const added = await addRefunds(container, input.order_id, input.refunds);
    return new StepResponse(added, {
      orderId: input.order_id,
      ids: added.map(({ id }) => id),
    });
  },
  async (added, { container }) => {
    if (added === undefined) return;
    await dropRefunds(container, added.orderId, added.ids);
  },
);

/** As 003's hook on Medusa's own cancel (hooks/cancel-request-accepted.ts). */
const answerWaitingStep = createStep(
  "answer-waiting-requests",
  async ({ order_id }: { order_id: string }, { container }) => {
    await acceptWaiting(container, order_id);
    await closeWaiting(container, order_id, "ended");
    return new StepResponse(null);
  },
);

interface OrderToCancel {
  id: string;
  items: { id: string }[];
  payment_collections: { id: string; payments: { id: string; captures: { id: string }[] }[] }[];
}

/** Answers the refunds written, for the caller to send. */
export const cancelPaidOrderWorkflow = createWorkflow(
  "cancel-paid-order",
  (input: CancelPaidInput) => {
    const { data } = useQueryGraphStep({
      entity: "order",
      fields: [
        "id",
        "status",
        "items.id",
        "fulfillments.canceled_at",
        "payment_collections.id",
        "payment_collections.payments.id",
        "payment_collections.payments.captures.id",
      ],
      filters: { id: input.order_id },
      options: { throwIfKeyNotFound: true },
    });
    const order = transform({ data }, ({ data }) => (data as unknown as [OrderToCancel])[0]);
    cancelValidateOrder({ order, input } as unknown as Parameters<typeof cancelValidateOrder>[0]);
    const ids = transform({ order }, ({ order: { items, payment_collections } }) => {
      const payments = payment_collections.flatMap((collection) => collection.payments);
      return {
        items: items.map((item) => item.id),
        collections: payment_collections.map((collection) => collection.id),
        uncaptured: payments.filter((p) => p.captures.length === 0).map((p) => p.id),
      };
    });
    keepAmountStep({ order_id: input.order_id, kept: input.kept });
    const released = deleteReservationsByLineItemsStep(ids.items);
    cancelOrdersStep({ orderIds: [input.order_id] });
    const refunds = addRefundsStep({ order_id: input.order_id, refunds: input.refunds });
    cancelPaymentStep({ paymentIds: ids.uncaptured });
    updatePaymentCollectionStep({
      selector: { id: ids.collections },
      update: { status: PaymentCollectionStatus.CANCELED },
    });
    answerWaitingStep({ order_id: input.order_id });
    recordChangesStep(
      transform({ input }, ({ input }) => [
        endedLine({
          order_id: input.order_id,
          from: input.from,
          to: "cancelled",
          by: input.canceled_by,
        }),
      ]),
    );
    emitEventStep({ eventName: "order.canceled", data: { id: input.order_id } });
    emitEventStep({
      eventName: "reservation-item.deleted",
      data: transform({ released, input }, ({ released, input }) =>
        released.map((id) => ({ id, order_id: input.order_id })),
      ),
    }).config({ name: "emit-reservation-item-deleted" });
    return new WorkflowResponse(refunds);
  },
);
