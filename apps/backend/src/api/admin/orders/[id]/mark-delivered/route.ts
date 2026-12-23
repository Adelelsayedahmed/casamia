import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../lib/order-lock";
import {
  type OrderRecord,
  orderStatus,
  readOrder,
  waitingRequest,
} from "../../../../../lib/order-view";
import { markDeliveredWorkflow } from "../../../../../workflows/mark-delivered";

const refused = (message: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, message);

/**
 * "Mark delivered" on the "Casamia order" panel (contracts/admin-api.md, research R16): only for an
 * order neither delivered nor cancelled, not while a request to cancel it waits (a delivered order
 * can no longer be cancelled), and not once Medusa's own Fulfill items was used. Checked again
 * under the order's lock, so pressed twice it delivers once. Answers the panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const orderId = req.params.id as string;
  const panel = await underOrderLock(req.scope, orderId, async () => {
    const order = await readOrder(req.scope, orderId);
    if (order === null) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "This order was not found");
    }
    const { status } = orderStatus(order);
    if (status === "cancelled") throw refused("This order is cancelled");
    if (status === "delivered") throw refused("This order is already delivered");
    if (waitingRequest(order) !== null) throw refused("Answer the cancellation request first");
    // Placed, so any fulfillment not cancelled is one made with Medusa's own Fulfill items and not
    // delivered yet: its pieces are no longer reserved, so it is finished there.
    if (order.fulfillments.some((f) => f.canceled_at === null)) {
      throw refused("This order was fulfilled in Medusa: use Mark as delivered on its fulfillment");
    }
    await markDeliveredWorkflow(req.scope).run({
      input: {
        order_id: orderId,
        items: order.items.map((item) => ({ id: item.id, quantity: item.quantity })),
        created_by: req.auth_context.actor_id,
      },
    });
    return casamiaPanel(req.scope, (await readOrder(req.scope, orderId)) as OrderRecord);
  });
  res.json(panel);
}
