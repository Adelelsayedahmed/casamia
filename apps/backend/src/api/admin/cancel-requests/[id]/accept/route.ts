import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows";
import { answerRequest } from "../../../../../lib/answer-request";

/**
 * "Accept and cancel" (research R15, FR-023): Medusa's own cancel, which gives the stock back and
 * voids the payment; its hook counts the request as accepted (workflows/cancel-request). Answers
 * the panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  await answerRequest(req, res, (orderId) =>
    cancelOrderWorkflow(req.scope).run({
      input: { order_id: orderId, canceled_by: req.auth_context.actor_id },
    }),
  );
}
