// Customers' requests to cancel an order (data-model.md D20, research R15, FR-022, FR-023). The
// routes check the order and the request under the order's lock first (lib/order-lock.ts).
//
// - Ask: a waiting request, linked to the order; `casamia.cancel_request.created` emails the
//   customer and the team.
// - Accept: Medusa's own `cancelOrderWorkflow`, run by the route. Its `orderCanceled` hook
//   (hooks/cancel-request-accepted.ts) counts the waiting request as accepted, so Medusa's own
//   "Cancel order" pressed while a request waits answers it too.
// - Decline: the request is declined and the order goes on; `casamia.cancel_request.declined`
//   emails the customer, who may ask again.
// The events go out once the workflow has finished.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { createRemoteLinkStep, emitEventStep } from "@medusajs/medusa/core-flows";
import { CANCEL_REQUEST_MODULE } from "../../modules/cancel-request";
import type CancelRequestModuleService from "../../modules/cancel-request/service";

export const CANCEL_REQUEST_CREATED = "casamia.cancel_request.created";
export const CANCEL_REQUEST_DECLINED = "casamia.cancel_request.declined";

const requests = (container: MedusaContainer) =>
  container.resolve<CancelRequestModuleService>(CANCEL_REQUEST_MODULE);

const createRequestStep = createStep(
  "create-cancel-request",
  async ({ reason }: { reason: string | null }, { container }) => {
    const request = await requests(container).createCancelRequests({ reason });
    return new StepResponse(request, request.id);
  },
  // Undone when a later step fails, so no request is left without its order. Medusa undoes a step that
  // failed itself too, with no id: there is nothing to undo, and deleting by no id empties the table.
  async (id, { container }) => {
    if (id === undefined) return;
    await requests(container).deleteCancelRequests(id);
  },
);

export const askToCancelWorkflow = createWorkflow(
  "ask-to-cancel",
  (input: { order_id: string; reason: string | null }) => {
    const request = createRequestStep({ reason: input.reason });
    const link = transform({ input, request }, ({ input, request }) => [
      {
        [Modules.ORDER]: { order_id: input.order_id },
        [CANCEL_REQUEST_MODULE]: { cancel_request_id: request.id },
      },
    ]);
    createRemoteLinkStep(link);
    emitEventStep({
      eventName: CANCEL_REQUEST_CREATED,
      data: transform({ request }, ({ request }) => ({ id: request.id })),
    });
    return new WorkflowResponse(request);
  },
);

const declineStep = createStep(
  "decline-cancel-request",
  async ({ id }: { id: string }, { container }) =>
    new StepResponse(
      await requests(container).updateCancelRequests({
        id,
        status: "declined",
        answered_at: new Date(),
      }),
    ),
);

export const declineCancelRequestWorkflow = createWorkflow(
  "decline-cancel-request",
  (input: { id: string }) => {
    declineStep(input);
    emitEventStep({
      eventName: CANCEL_REQUEST_DECLINED,
      data: transform({ input }, ({ input }) => ({ id: input.id })),
    });
    return new WorkflowResponse(input.id);
  },
);

/** Counts the order's waiting request, if any, as accepted: the order is cancelled. */
export async function acceptWaiting(container: MedusaContainer, orderId: string): Promise<void> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["cancel_requests.id", "cancel_requests.status"],
    filters: { id: orderId },
  });
  // The order was cancelled just now, so it is there.
  const [order] = data as unknown as [{ cancel_requests: { id: string; status: string }[] }];
  const waiting = order.cancel_requests.filter((r) => r.status === "waiting");
  if (waiting.length === 0) return;
  await requests(container).updateCancelRequests(
    waiting.map(({ id }) => ({ id, status: "accepted" as const, answered_at: new Date() })),
  );
}
