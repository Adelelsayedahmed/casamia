import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { refuse } from "../../../../../../lib/bag-answers";
import { writeReview } from "../../../../../../lib/order-reviews";
import { orderByKey } from "../../../../../../lib/own-order";
import { WriteReview } from "./validators";

/**
 * "Write a review" on the order's private page (contracts/store-api.md "Orders", FR-041). Answers the
 * order's page (201).
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = WriteReview.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = await orderByKey(req);
  if (orderId === null) {
    refuse(res, "no_order");
    return;
  }
  await writeReview(req, res, orderId, body.data);
}
