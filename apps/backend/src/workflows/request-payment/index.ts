// "Request payment" on the "Casamia order" panel (feature 004, FR-007, FR-008, data-model.md D31,
// research R9): the request with its amount and its link's end, a payment collection of its own for
// that amount, and their links. A request still waiting is replaced: its link stops working. The
// customer gets "Payment requested". The route checks the order and the amount under its lock.
import { generateEntityId, Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  createPaymentCollectionsStep,
  createRemoteLinkStep,
  emitEventStep,
} from "@medusajs/medusa/core-flows";
import { keyHash } from "../../lib/order-key";
import { closeWaiting, requestService, secretOf } from "../../lib/payment-requests";
import { requestKeyFor } from "../../lib/request-key";
import { PAYMENT_REQUEST_MODULE } from "../../modules/payment-request";

/** Emitted when the team asked for a payment (contracts/emails.md). */
export const PAYMENT_REQUEST_CREATED = "casamia.payment_request.created";

export interface RequestPaymentInput {
  order_id: string;
  /** Whole pounds, from 1 up to what is still to pay. */
  amount: number;
  expires_at: Date;
  /** The team member who asked (their user id). */
  created_by: string;
}

const createRequestStep = createStep(
  "create-payment-request",
  async (input: Omit<RequestPaymentInput, "order_id">, { container }) => {
    const id = generateEntityId(undefined, "preq");
    await requestService(container).createPaymentRequests({
      id,
      amount: input.amount,
      key_hash: keyHash(requestKeyFor(id, secretOf(container))),
      expires_at: input.expires_at,
      created_by: input.created_by,
    });
    return new StepResponse(id, id);
  },
  // Undone when a later step fails, so no request is left without its order. Medusa undoes a step that
  // failed itself too, with no id: there is nothing to undo, and deleting by no id empties the table.
  async (id, { container }) => {
    if (id === undefined) return;
    await requestService(container).deletePaymentRequests(id);
  },
);

/** Last, once all of the new request is done: if it can't be, the one before it still works. */
const replaceWaitingStep = createStep(
  "replace-waiting-payment-request",
  async ({ order_id, requestId }: { order_id: string; requestId: string }, { container }) => {
    await closeWaiting(container, order_id, "replaced", ({ id }) => id !== requestId);
    return new StepResponse(null);
  },
);

export const requestPaymentWorkflow = createWorkflow(
  "request-payment",
  (input: RequestPaymentInput) => {
    const collections = createPaymentCollectionsStep(
      transform({ input }, ({ input }) => [{ currency_code: "egp", amount: input.amount }]),
    );
    const requestId = createRequestStep(input);
    createRemoteLinkStep(
      transform({ requestId, collections }, ({ requestId, collections }) => [
        {
          [PAYMENT_REQUEST_MODULE]: { payment_request_id: requestId },
          [Modules.PAYMENT]: { payment_collection_id: (collections[0] as { id: string }).id },
        },
      ]),
    ).config({ name: "link-request-to-its-collection" });
    createRemoteLinkStep(
      transform({ input, requestId }, ({ input, requestId }) => [
        {
          [Modules.ORDER]: { order_id: input.order_id },
          [PAYMENT_REQUEST_MODULE]: { payment_request_id: requestId },
        },
      ]),
    ).config({ name: "link-request-to-its-order" });
    emitEventStep({
      eventName: PAYMENT_REQUEST_CREATED,
      data: transform({ input, requestId }, ({ input, requestId }) => ({
        id: input.order_id,
        request_id: requestId,
      })),
    });
    replaceWaitingStep({ order_id: input.order_id, requestId });
    return new WorkflowResponse(requestId);
  },
);
