import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { CancelBody, cancelPlaced } from "../../../../../lib/cancel-order";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../lib/order-lock";
import { type OrderRecord, orderStatus, readOrder } from "../../../../../lib/order-view";
import { askedBy } from "../../../../../lib/staff";
import { sendRefunds } from "../../../../../workflows/refund";

/**
 * "Cancel order" on the "Casamia order" panel (feature 004 phase 4, contracts/admin-api.md), for a
 * customer who asked by phone or WhatsApp: only an order still placed. With money paid on it, the
 * body says what is kept (FR-017) and the rest goes back, online money through Paymob, the rest by
 * bank transfer. Checked under the order's lock, so pressed twice it cancels once. Answers the
 * panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = CancelBody.safeParse(req.body ?? {});
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = req.params.id as string;
  const cancelled = await underOrderLock(req.scope, orderId, async () => {
    const order = await readOrder(req.scope, orderId);
    if (order === null) return "no_order" as const;
    const { status } = orderStatus(order);
    if (status !== "placed") return status;
    return cancelPlaced(req.scope, order, {
      kept: body.data.kept,
      by: req.auth_context.actor_id,
      role: askedBy(req).role,
    });
  });
  if (typeof cancelled === "string") {
    refuse(res, cancelled);
    return;
  }
  await sendRefunds(req.scope, orderId, cancelled.refunds);
  res.json(
    await casamiaPanel(
      req.scope,
      (await readOrder(req.scope, orderId)) as OrderRecord,
      askedBy(req).role,
    ),
  );
}
