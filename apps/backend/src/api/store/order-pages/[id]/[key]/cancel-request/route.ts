import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { type Refusal, refuse } from "../../../../../../lib/bag-answers";
import { keyMatches } from "../../../../../../lib/order-key";
import { underOrderLock } from "../../../../../../lib/order-lock";
import {
  type OrderRecord,
  orderStatus,
  orderView,
  readOrder,
  waitingRequest,
} from "../../../../../../lib/order-view";
import { askToCancelWorkflow } from "../../../../../../workflows/cancel-request";
import { AskToCancel } from "./validators";

/**
 * "Ask to cancel" on the order's private page (contracts/store-api.md "Orders", research R15,
 * FR-022): a waiting request with the customer's reason, for an order neither delivered nor
 * cancelled, one at a time. Nothing is cancelled until the team accepts. Checked again under the
 * order's lock, so asked twice at once it makes one request. Answers the order's page (201).
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = AskToCancel.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = req.params.id as string;
  const outcome = await underOrderLock(req.scope, orderId, async (): Promise<Refusal | null> => {
    const order = await readOrder(req.scope, orderId);
    if (order === null || !keyMatches(req.params.key as string, order.metadata?.page_key_hash)) {
      return "no_order";
    }
    const { status } = orderStatus(order);
    if (status !== "placed") return status;
    if (waitingRequest(order) !== null) return "already_waiting";
    const reason = body.data.reason ?? "";
    await askToCancelWorkflow(req.scope).run({
      input: { order_id: orderId, reason: reason === "" ? null : reason },
    });
    return null;
  });
  if (outcome !== null) {
    refuse(res, outcome);
    return;
  }
  const order = (await readOrder(req.scope, orderId)) as OrderRecord;
  res.status(201).json(await orderView(req.scope, order, req.locale));
}
