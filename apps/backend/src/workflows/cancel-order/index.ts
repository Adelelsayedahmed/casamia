// Cancelling an order nothing was paid on: Medusa's own cancel, with who did it in the order's
// timeline (feature 005, FR-002). One with money paid is cancelled by ../cancel-paid-order.
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows";
import { endedLine, recordChangesStep } from "../team-change";

export interface CancelUnpaidInput {
  order_id: string;
  /** The team member who cancels it (their user id). */
  canceled_by: string;
  /** The stage it was at. */
  from: string;
}

export const cancelUnpaidOrderWorkflow = createWorkflow(
  "cancel-unpaid-order",
  (input: CancelUnpaidInput) => {
    cancelOrderWorkflow.runAsStep({
      input: { order_id: input.order_id, canceled_by: input.canceled_by },
    });
    recordChangesStep(
      transform({ input }, ({ input: { order_id, from, canceled_by } }) => [
        endedLine({ order_id, from, to: "cancelled", by: canceled_by }),
      ]),
    );
    return new WorkflowResponse(null);
  },
);
