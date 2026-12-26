import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../../../lib/bag-answers";
import { orderOfAccount } from "../../../../../../../lib/own-order";
import { askReturn } from "../../../../../../../lib/returns";
import { AskReturn } from "../../../../../order-pages/[id]/[key]/returns/validators";

/**
 * "Ask to return" on the account's order page (contracts/store-api.md "Orders", FR-033 to
 * FR-036). Answers the order's page (201).
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = AskReturn.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = await orderOfAccount(req);
  if (orderId === null) {
    refuse(res, "no_order");
    return;
  }
  await askReturn(req, res, orderId, body.data);
}
