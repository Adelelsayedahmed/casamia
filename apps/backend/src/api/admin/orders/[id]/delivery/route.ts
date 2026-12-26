import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { type Refusal, refuse } from "../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { type DeliveryPlan, isNewSlot, planOf } from "../../../../../lib/delivery-plan";
import { egyptDay } from "../../../../../lib/egypt-days";
import { underOrderLock } from "../../../../../lib/order-lock";
import {
  type OrderRecord,
  orderStatus,
  readOrder,
  waitingRequest,
} from "../../../../../lib/order-view";
import { askedBy } from "../../../../../lib/staff";
import { planDeliveryWorkflow } from "../../../../../workflows/plan-delivery";
import { PlanDelivery } from "./validators";

/**
 * Sets, changes or removes the day an order is delivered, its hours, who brings it and the driver's note
 * (contracts/admin-api.md "Deliveries", FR-008), under the order's lock: only what the person saw is
 * replaced, never what someone else saved meanwhile. A new day or new hours are for today or later, and
 * wait while the customer asks to cancel; the rest can still be changed once the day has passed.
 * Answers the panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = PlanDelivery.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const { seen, day, ...rest } = body.data;
  const after: DeliveryPlan | null = day === null ? null : { day, ...rest };
  const orderId = req.params.id as string;
  const refused = await underOrderLock(req.scope, orderId, async (): Promise<Refusal | null> => {
    const order = await readOrder(req.scope, orderId);
    if (order === null) return "no_order";
    if (orderStatus(order).status !== "placed") return "closed_order";
    const before = planOf(order.order_progress);
    if (JSON.stringify(before) === JSON.stringify(after)) return null;
    if (JSON.stringify(before) !== JSON.stringify(seen)) return "delivery_changed";
    if (after !== null && isNewSlot(before, after)) {
      if (after.day < egyptDay(new Date())) return "past_day";
      if (waitingRequest(order) !== null) return "cancel_request_waiting";
    }
    await planDeliveryWorkflow(req.scope).run({
      input: { order_id: orderId, before, after, by: req.auth_context.actor_id },
    });
    return null;
  });
  if (refused !== null) {
    refuse(res, refused);
    return;
  }
  const order = (await readOrder(req.scope, orderId)) as OrderRecord;
  res.json(await casamiaPanel(req.scope, order, askedBy(req).role));
}
