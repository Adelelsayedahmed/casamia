import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { adminReviews } from "../../../lib/reviews";
import { ListReviews } from "./validators";

/** Every review, newest first, or those of one status (`?status=`). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const query = ListReviews.safeParse(req.query);
  if (!query.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Unknown status");
  }
  const { status } = query.data;
  res.json({ reviews: await adminReviews(req.scope, status === undefined ? {} : { status }) });
}
