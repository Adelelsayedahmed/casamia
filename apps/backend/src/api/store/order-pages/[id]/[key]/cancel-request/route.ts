import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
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
 * cancelled, one at a time. Nothing is cancelled until the team accepts. The key is checked first;
 * the rest again under the order's lock, so asked twice at once it makes one request. Answers the
 * order's page (201).
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = AskToCancel.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = req.params.id as string;
  // The key first, outside the lock: without it, nobody makes the order's own changes wait.
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["metadata"],
    filters: { id: orderId },
  });
  const [keyed] = data as { metadata: { page_key_hash?: unknown } | null }[];
  if (keyed === undefined || !keyMatches(req.params.key as string, keyed.metadata?.page_key_hash)) {
    refuse(res, "no_order");
    return;
  }
  const outcome = await underOrderLock(req.scope, orderId, async (): Promise<Refusal | null> => {
    // Orders are never deleted, so the order just found is there.
    const order = (await readOrder(req.scope, orderId)) as OrderRecord;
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
