// "Mark delivered" (research R16, contracts/admin-api.md): one delivery of every line, made and
// marked delivered in one step, in place of Medusa's three. Medusa's own workflows take the
// pieces out of the Workshop's stock and send `delivery.created`, which emails the customer.
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import {
  createOrderFulfillmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
} from "@medusajs/medusa/core-flows";

export interface MarkDeliveredInput {
  order_id: string;
  /** Every line of the order, with its whole quantity (partial deliveries come with feature 005). */
  items: { id: string; quantity: number }[];
  /** The team member who pressed it. */
  created_by: string;
}

export const markDeliveredWorkflow = createWorkflow(
  "mark-delivered",
  (input: MarkDeliveredInput) => {
    const fulfillment = createOrderFulfillmentWorkflow.runAsStep({
      input: { order_id: input.order_id, items: input.items, created_by: input.created_by },
    });
    const fulfillmentId = transform({ fulfillment }, ({ fulfillment }) => fulfillment.id);
    markOrderFulfillmentAsDeliveredWorkflow.runAsStep({
      input: { orderId: input.order_id, fulfillmentId },
    });
    return new WorkflowResponse(fulfillmentId);
  },
);
