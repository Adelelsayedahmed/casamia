import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { askSettingsOf, DEFAULT_LINK_DAYS, linkEnd } from "../../../../../lib/ask-settings";
import { refuse } from "../../../../../lib/bag-answers";
import { casamiaPanel } from "../../../../../lib/casamia-panel";
import { underOrderLock } from "../../../../../lib/order-lock";
import { methodOf, moneyOf } from "../../../../../lib/order-payments";
import { type OrderRecord, orderTotals, readOrder } from "../../../../../lib/order-view";
import { askedBy } from "../../../../../lib/staff";
import { readStore } from "../../../../../lib/orders-email";
import { requestPaymentWorkflow } from "../../../../../workflows/request-payment";
import { RequestPayment } from "./validators";

/**
 * "Request payment" on the "Casamia order" panel (feature 004, FR-007, FR-008,
 * contracts/admin-api.md): any whole amount up to what is still to pay, on an order not cancelled.
 * Asked again, the new request replaces the one waiting. Under the order's lock, so two team
 * members asking at once leave one link working. The customer is emailed "Payment requested".
 * Answers the panel.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = RequestPayment.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid", { message: (body.error.issues[0] as { message: string }).message });
    return;
  }
  const orderId = req.params.id as string;
  const answer = await underOrderLock(req.scope, orderId, async () => {
    const order = await readOrder(req.scope, orderId);
    if (order === null) return "no_order" as const;
    const money = moneyOf(order, orderTotals(order).total);
    if (money.cancelled) return "cancelled" as const;
    if (money.stillToPay === 0) {
      return methodOf(order) === "online" ? ("online_order" as const) : ("nothing_to_pay" as const);
    }
    if (body.data.amount > money.stillToPay) return "too_much" as const;
    const { linkDays } = askSettingsOf((await readStore(req.scope)).metadata);
    await requestPaymentWorkflow(req.scope).run({
      input: {
        order_id: orderId,
        amount: body.data.amount,
        expires_at: linkEnd(linkDays ?? DEFAULT_LINK_DAYS),
        created_by: req.auth_context.actor_id,
      },
    });
    return casamiaPanel(
      req.scope,
      (await readOrder(req.scope, orderId)) as OrderRecord,
      askedBy(req).role,
    );
  });
  if (typeof answer === "string") {
    refuse(res, answer);
    return;
  }
  res.status(201).json(answer);
}
