import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { refuse } from "../../../../../../../lib/bag-answers";
import { orderByKey } from "../../../../../../../lib/own-order";
import { quoteReturn } from "../../../../../../../lib/returns";
import { QuoteReturn } from "../validators";

/**
 * What the customer would get back for these pieces, shown before they send the request
 * (contracts/store-api.md "Orders", FR-036). Changes nothing.
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = QuoteReturn.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = await orderByKey(req);
  if (orderId === null) {
    refuse(res, "no_order");
    return;
  }
  await quoteReturn(req, res, orderId, body.data);
}
