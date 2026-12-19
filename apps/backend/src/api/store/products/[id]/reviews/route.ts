import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { productReviews } from "../../../../../lib/reviews";

/**
 * The approved reviews of a product the shop shows, newest first (contracts/store-api.md
 * "Reviews"); each in the language it was written in, whatever the request's.
 */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  const { id } = req.params as { id: string };
  res.json({ reviews: await productReviews(req.scope, id) });
}
