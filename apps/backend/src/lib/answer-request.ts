// The team's answer to a request to cancel (contracts/admin-api.md "Casamia order", research R15,
// FR-023): only a waiting request is answered, checked under its order's lock.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { casamiaPanel } from "./casamia-panel";
import { underOrderLock } from "./order-lock";
import { type CancelRequestRecord, type OrderRecord, readOrder } from "./order-view";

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
    await answer(orderId, requestId);
    return casamiaPanel(req.scope, (await readOrder(req.scope, orderId)) as OrderRecord);
  });
  res.json(panel);
}
