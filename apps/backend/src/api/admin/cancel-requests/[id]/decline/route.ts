import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { answerRequest } from "../../../../../lib/answer-request";
import { declineCancelRequestWorkflow } from "../../../../../workflows/cancel-request";

/**
 * "Decline" (research R15, FR-023): the order goes on, the customer is emailed and may ask again.
 * Answers the panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  await answerRequest(req, res, async (_order, requestId) => {
    await declineCancelRequestWorkflow(req.scope).run({ input: { id: requestId } });
    return { refunds: [] };
  });
}
