import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { homepageReviews } from "../../../../lib/reviews";

/** The approved reviews the team picked for the homepage, newest first. */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.json({ reviews: await homepageReviews(req.scope) });
}
