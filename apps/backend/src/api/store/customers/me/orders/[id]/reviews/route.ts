import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../../../lib/bag-answers";
import { writeReview } from "../../../../../../../lib/order-reviews";
import { orderOfAccount } from "../../../../../../../lib/own-order";
import { WriteReview } from "../../../../../order-pages/[id]/[key]/reviews/validators";

/**
 * "Write a review" on the account's order page (contracts/store-api.md "Accounts", FR-041): as the
 * order's private page, for an order of the account or with its email. Answers the order's page
 * (201).
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = WriteReview.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = await orderOfAccount(req);
  if (orderId === null) {
    refuse(res, "no_order");
    return;
  }
  await writeReview(req, res, orderId, body.data);
}
