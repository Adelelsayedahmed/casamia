import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { answerRequest } from "../../../../../lib/answer-request";
import { refuse } from "../../../../../lib/bag-answers";
import { CancelBody, cancelPlaced } from "../../../../../lib/cancel-order";
import { askedBy } from "../../../../../lib/staff";

/**
 * "Accept and cancel" (research R15, FR-023): the order is cancelled, its stock given back, and the
 * request counts as accepted. With money paid on it (feature 004, FR-017), the body says what is
 * kept and the rest goes back. Answers the panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = CancelBody.safeParse(req.body ?? {});
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  await answerRequest(req, res, (order) =>
    cancelPlaced(req.scope, order, {
      kept: body.data.kept,
      by: req.auth_context.actor_id,
      role: askedBy(req).role,
    }),
  );
}
