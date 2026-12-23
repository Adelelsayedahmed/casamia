// Once Medusa cancels an order, by "Accept and cancel" on our panel or by its own "Cancel order",
// a request to cancel it that waits is answered: accepted (research R15, D20). The "Order
// cancelled" email then says "as you asked".
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows";
import { acceptWaiting } from "../cancel-request";

cancelOrderWorkflow.hooks.orderCanceled(async ({ order }, { container }) => {
  await acceptWaiting(container, (order as { id: string }).id);
});
