import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { type Refusal, refuse } from "../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../lib/order-lock";
import { moneyOf } from "../../../../../lib/order-payments";
import { isMove, movesOf } from "../../../../../lib/order-stages";
import { whatItNeeds } from "../../../../../lib/order-timeline";
import {
  type OrderRecord,
  orderTotals,
  readOrder,
  stageOf,
  waitingRequest,
} from "../../../../../lib/order-view";
import { unpaidRequest } from "../../../../../lib/payment-requests";
import { askedBy } from "../../../../../lib/staff";
import { workshopOrder } from "../../../../../lib/workshop";
import { moveOrderWorkflow } from "../../../../../workflows/move-order";
import { MoveOrder } from "./validators";

/**
 * Moves an order to its next stage, or back to an earlier one (contracts/admin-api.md "Stages", FR-002).
 * Checked under the order's lock, so of two people at once the second is told where it stands now.
 * Starting production waits for the answer to a cancellation request, and asks first while a payment
 * the team asked for is not paid (FR-004). Answers the panel, or the workshop's own view.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = MoveOrder.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const { from, to, confirmUnpaid } = body.data;
  const orderId = req.params.id as string;
  const { role } = askedBy(req);
  const workshop = role === "workshop";
  const refused = await underOrderLock(
    req.scope,
    orderId,
    async (): Promise<[Refusal, object?] | null> => {
      const order = await readOrder(req.scope, orderId);
      if (order === null) return ["no_order"];
      const stage = stageOf(order);
      const { hasMadeToOrder } = await whatItNeeds(req.scope, order);
      // Nothing of it is the workshop's to make.
      if (workshop && !hasMadeToOrder) return ["no_order"];
      if (stage !== from) return ["moved_meanwhile", { stage }];
      if (!isMove(movesOf(stage, hasMadeToOrder, role), to)) return ["not_a_move"];
      if (from === "placed" && to === "in_production") {
        if (waitingRequest(order) !== null) return ["cancel_request_waiting"];
        const amount = unpaidRequest(
          order.payment_requests,
          moneyOf(order, orderTotals(order).total),
        );
        if (amount !== null && workshop) {
          return ["payment_waiting", { message: "Sales or the owner starts this one" }];
        }
        if (amount !== null && confirmUnpaid !== true) return ["payment_waiting", { amount }];
      }
      await moveOrderWorkflow(req.scope).run({
        input: { order_id: orderId, from: stage, to, by: req.auth_context.actor_id },
      });
      return null;
    },
  );
  if (refused !== null) {
    refuse(res, ...refused);
    return;
  }
  res.json(
    workshop
      ? await workshopOrder(req.scope, orderId, role)
      : await casamiaPanel(req.scope, (await readOrder(req.scope, orderId)) as OrderRecord, role),
  );
}
