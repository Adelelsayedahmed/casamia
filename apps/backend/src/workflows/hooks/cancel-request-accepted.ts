// Once Medusa cancels an order, by "Accept and cancel" on our panel or by its own "Cancel order",
// a request to cancel it that waits is answered: accepted (research R15, D20). The "Order
// cancelled" email then says "as you asked". A payment the team asked for no longer waits either:
// its link stops working (feature 004, FR-008).
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows";
import { closeWaiting } from "../../lib/payment-requests";
import { acceptWaiting } from "../cancel-request";

cancelOrderWorkflow.hooks.orderCanceled(async ({ order }, { container }) => {
  const { id } = order as { id: string };
  await acceptWaiting(container, id);
  await closeWaiting(container, id, "ended");
});
