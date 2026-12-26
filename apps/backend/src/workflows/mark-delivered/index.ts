// "Mark delivered" (research R16, contracts/admin-api.md): one delivery of every line, made and
// marked delivered in one step, in place of Medusa's three. Medusa's own workflows take the
// pieces out of the Workshop's stock and send `delivery.created`, which emails the customer.
// With money still to pay, the cash collected on delivery is recorded first, in the same step
// (feature 004, FR-014): "Order delivered" then says the order is paid.
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  createOrderFulfillmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
} from "@medusajs/medusa/core-flows";
import { egyptDay } from "../../lib/egypt-days";
import { recordPaymentWorkflow } from "../record-payment";
import { endedLine, recordChangesStep } from "../team-change";

export interface MarkDeliveredInput {
  order_id: string;
  /** Every line of the order, with its whole quantity (partial deliveries come with feature 005). */
  items: { id: string; quantity: number }[];
  /** The team member who pressed it. */
  created_by: string;
  /** The stage it was at, for its timeline (feature 005, FR-002). */
  from: string;
  /** The cash collected on delivery: what was still to pay; null when nothing was. */
  collected: number | null;
}

export const markDeliveredWorkflow = createWorkflow(
  "mark-delivered",
  (input: MarkDeliveredInput) => {
    when("record-the-cash", { input }, ({ input }) => input.collected !== null).then(() => {
      recordPaymentWorkflow.runAsStep({
        input: transform({ input }, ({ input }) => ({
          order_id: input.order_id,
          amount: input.collected as number,
          way: "cash_on_delivery" as const,
          paid_on: egyptDay(new Date()),
          note: null,
          recorded_by: input.created_by,
          notify: false,
        })),
      });
    });
    const fulfillment = createOrderFulfillmentWorkflow.runAsStep({
      input: { order_id: input.order_id, items: input.items, created_by: input.created_by },
    });
    const fulfillmentId = transform({ fulfillment }, ({ fulfillment }) => fulfillment.id);
    markOrderFulfillmentAsDeliveredWorkflow.runAsStep({
      input: { orderId: input.order_id, fulfillmentId },
    });
    recordChangesStep(
      transform({ input }, ({ input }) => [
        endedLine({
          order_id: input.order_id,
          from: input.from,
          to: "delivered",
          by: input.created_by,
        }),
      ]),
    );
    return new WorkflowResponse(fulfillmentId);
  },
);
