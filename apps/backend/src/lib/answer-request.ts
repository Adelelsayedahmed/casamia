// The team's answer to a request to cancel (contracts/admin-api.md "Casamia order", research R15,
// FR-023): only a waiting request on an order still placed is answered, checked under its order's
// lock. Medusa's own buttons can deliver or cancel an order while a request waits; such a request
// is left as it is, and the panel no longer shows it.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { casamiaPanel } from "./casamia-panel";
import { underOrderLock } from "./order-lock";
import { type CancelRequestRecord, type OrderRecord, orderStatus, readOrder } from "./order-view";

/** Answers the request in the address with `answer`, then the order's panel. */
export async function answerRequest(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  answer: (orderId: string, requestId: string) => Promise<unknown>,
): Promise<void> {
  const requestId = req.params.id as string;
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cancel_request",
    fields: ["id", "order.id"],
    filters: { id: requestId },
  });
  const [request] = data as { order: { id: string } }[];
  if (request === undefined) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This request was not found");
  }
  const orderId = request.order.id;
  const panel = await underOrderLock(req.scope, orderId, async () => {
    const order = (await readOrder(req.scope, orderId)) as OrderRecord;
    // The request is linked to this order, so it is among its requests.
    const current = order.cancel_requests.find((r) => r.id === requestId) as CancelRequestRecord;
    if (current.status !== "waiting") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Only a waiting request can be answered",
      );
    }
    const { status } = orderStatus(order);
    if (status !== "placed") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        status === "delivered" ? "This order is already delivered" : "This order is cancelled",
      );
    }
    await answer(orderId, requestId);
    return casamiaPanel(req.scope, (await readOrder(req.scope, orderId)) as OrderRecord);
  });
  res.json(panel);
}
