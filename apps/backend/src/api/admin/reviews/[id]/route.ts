import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { changeReview } from "../../../../lib/reviews";
import type { ChangeReviewBody } from "../validators";

/** Approves or rejects a review, or puts it on or off the homepage. */
export async function POST(
  req: AuthenticatedMedusaRequest<ChangeReviewBody>,
  res: MedusaResponse,
): Promise<void> {
  const { id } = req.params as { id: string };
  res.json({ review: await changeReview(req.scope, id, req.validatedBody) });
}
