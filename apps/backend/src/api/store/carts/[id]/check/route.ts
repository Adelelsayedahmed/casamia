import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { answerBag } from "../answer-bag";

/**
 * The bag check (contracts/store-api.md, research R4): today's prices, custom sizes priced again,
 * the lines that can no longer be ordered, and the totals. Run when the bag or checkout opens.
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  await answerBag(req, res);
}
