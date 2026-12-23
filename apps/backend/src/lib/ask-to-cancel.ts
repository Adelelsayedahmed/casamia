// "Ask to cancel" (contracts/store-api.md "Orders" and "Accounts", research R15, FR-022), for the
// order's private page and the account's order page alike: a waiting request with the customer's
// reason, for an order neither delivered nor cancelled, one at a time. Nothing is cancelled until
// the team accepts.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { askToCancelWorkflow } from "../workflows/cancel-request";
import { type Refusal, refuse } from "./bag-answers";
import { underOrderLock } from "./order-lock";
import { type OrderRecord, orderStatus, orderView, readOrder, waitingRequest } from "./order-view";

/**
 * Asks to cancel the order, the customer's right to it already checked, and answers the order's
 * page (201). The order is checked again under its lock, so asked twice at once it makes one
 * request.
 */
export async function askToCancel(
  req: Pick<MedusaRequest, "scope" | "locale">,
  res: MedusaResponse,
  orderId: string,
  reason: string | undefined,
): Promise<void> {
  const outcome = await underOrderLock(req.scope, orderId, async (): Promise<Refusal | null> => {
    // Orders are never deleted, so the order just found is there.
    const order = (await readOrder(req.scope, orderId)) as OrderRecord;
    const { status } = orderStatus(order);
    if (status !== "placed") return status;
    if (waitingRequest(order) !== null) return "already_waiting";
    const said = reason ?? "";
    await askToCancelWorkflow(req.scope).run({
      input: { order_id: orderId, reason: said === "" ? null : said },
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
