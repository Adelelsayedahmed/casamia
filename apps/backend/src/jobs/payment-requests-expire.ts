// Every 15 minutes, a payment the team asked for whose link ran out unpaid is ended (feature 004,
// FR-008, data-model.md D31, research R9). The page and the panel already say so from its end; the
// team may then ask again. Nothing is cancelled on the order.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { underOrderLock } from "../lib/order-lock";
import { closeWaiting, statusNow } from "../lib/payment-requests";

export async function endPastRequests(container: MedusaContainer, now = Date.now()): Promise<void> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "payment_request",
    fields: ["id", "order.id"],
    filters: { status: "waiting", expires_at: { $lte: new Date(now) } },
  });
  for (const { order } of data as unknown as { order: { id: string } }[]) {
    await underOrderLock(container, order.id, () =>
      closeWaiting(container, order.id, "ended", (r) => statusNow(r, now) === "ended"),
    );
  }
}

export default async function paymentRequestsExpireJob(container: MedusaContainer): Promise<void> {
  await endPastRequests(container);
}

export const config = { name: "payment-requests-expire", schedule: "*/15 * * * *" };
