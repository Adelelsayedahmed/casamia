import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError, Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../lib/order-lock";
import { moneyOf } from "../../../../../lib/order-payments";
import {
  type OrderRecord,
  orderStatus,
  orderTotals,
  readOrder,
  stageOf,
  waitingRequest,
} from "../../../../../lib/order-view";
import { askedBy } from "../../../../../lib/staff";
import { markDeliveredWorkflow } from "../../../../../workflows/mark-delivered";
import { MarkDelivered } from "./validators";

const refused = (message: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, message);

/**
 * "Mark delivered" on the "Casamia order" panel (contracts/admin-api.md, research R16): only for an
 * order neither delivered nor cancelled, not while a request to cancel it waits (a delivered order
 * can no longer be cancelled), not while the Owner is changing its pieces, and not once Medusa's own
 * Fulfill items was used. With money still
 * to pay, the cash collected is that amount and is recorded with the delivery (feature 004,
 * FR-014). Checked again under the order's lock, so pressed twice it delivers once. Answers the
 * panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = MarkDelivered.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const { collected = null } = body.data;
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
    const changing = await req.scope
      .resolve(Modules.ORDER)
      .listOrderChanges({ order_id: orderId, status: ["pending", "requested"] }, { take: 1 });
    if (changing.length > 0) {
      throw refused("Its pieces are being changed: confirm or cancel “Edit order” first");
    }
    // Placed, so any fulfillment not cancelled is one made with Medusa's own Fulfill items and not
    // delivered yet: its pieces are no longer reserved, so it is finished there.
    if (order.fulfillments.some((f) => f.canceled_at === null)) {
      throw refused("This order was fulfilled in Medusa: use Mark as delivered on its fulfillment");
    }
    const { stillToPay } = moneyOf(order, orderTotals(order).total);
    if (stillToPay === 0 && collected !== null) return "nothing_to_pay" as const;
    if (stillToPay > 0 && collected !== stillToPay) return "collected" as const;
    await markDeliveredWorkflow(req.scope).run({
      input: {
        order_id: orderId,
        items: order.items.map((item) => ({ id: item.id, quantity: item.quantity })),
        created_by: req.auth_context.actor_id,
        from: stageOf(order),
        collected,
      },
    });
    return casamiaPanel(
      req.scope,
      (await readOrder(req.scope, orderId)) as OrderRecord,
      askedBy(req).role,
    );
  });
  if (typeof panel === "string") {
    refuse(res, panel);
    return;
  }
  res.json(panel);
}
