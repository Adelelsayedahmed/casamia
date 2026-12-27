import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { askToCancel } from "../../../../../../lib/ask-to-cancel";
import { refuse } from "../../../../../../lib/bag-answers";
import { orderByKey } from "../../../../../../lib/own-order";
import { AskToCancel } from "./validators";

/**
 * "Ask to cancel" on the order's private page (contracts/store-api.md "Orders", research R15,
 * FR-022). Answers the order's page (201).
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = AskToCancel.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = await orderByKey(req);
  if (orderId === null) {
    refuse(res, "no_order");
    return;
  }
  await askToCancel(req, res, orderId, body.data.reason);
}
