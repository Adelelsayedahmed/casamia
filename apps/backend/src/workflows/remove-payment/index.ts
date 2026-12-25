// A payment the team recorded by mistake, removed on the "Casamia order" panel (feature 004 phase
// 2, FR-015, data-model.md D30, D35, research R8): a Medusa refund of the whole payment, marked
// `metadata.removed`, which keeps who removed it and when. Medusa's own refund workflow is not used:
// it would add a credit line that lowers what the order costs, and a mistake changes nothing of the
// order's total. Its order transaction is added as Medusa's would, so Medusa's own order page shows
// the money as it is. Nothing goes back to anyone: the customer is not emailed.
import type { RefundDTO } from "@medusajs/framework/types";
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { addOrderTransactionStep, refundPaymentStep } from "@medusajs/medusa/core-flows";

export interface RemovePaymentInput {
  order_id: string;
  /** The recorded payment, captured in full. */
  payment_id: string;
  /** What was captured on it. */
  amount: number;
  /** The team member who removed it (their user id). */
  removed_by: string;
}

export const removePaymentWorkflow = createWorkflow(
  "remove-payment",
  (input: RemovePaymentInput) => {
    const payment = refundPaymentStep(
      transform({ input }, ({ input }) => ({
        payment_id: input.payment_id,
        amount: input.amount,
        created_by: input.removed_by,
        metadata: { removed: true },
        // Removed once, even if asked twice.
        idempotency_key: `removed:${input.payment_id}`,
      })),
    );
    addOrderTransactionStep(
      transform({ input, payment }, ({ input, payment }) => {
        // A removed payment has one refund, the one just written.
        const [refund] = payment.refunds as RefundDTO[];
        return {
          order_id: input.order_id,
          amount: -input.amount,
          currency_code: "egp",
          reference: "refund",
          reference_id: (refund as RefundDTO).id,
        };
      }),
    );
    return new WorkflowResponse(input.payment_id);
  },
);
