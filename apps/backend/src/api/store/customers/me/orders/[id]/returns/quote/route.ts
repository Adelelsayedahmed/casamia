import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../../../../lib/bag-answers";
import { orderOfAccount } from "../../../../../../../../lib/own-order";
import { quoteReturn } from "../../../../../../../../lib/returns";
import { QuoteReturn } from "../../../../../../order-pages/[id]/[key]/returns/validators";

/**
 * What the customer would get back for these pieces, shown before they send the request
 * (contracts/store-api.md "Orders", FR-036). Changes nothing.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = QuoteReturn.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = await orderOfAccount(req);
  if (orderId === null) {
    refuse(res, "no_order");
    return;
  }
  await quoteReturn(req, res, orderId, body.data);
}
