// An order's delivery day set, changed or removed (feature 005, FR-008, FR-012, contracts/admin-api.md
// "Deliveries"): the plan on its row, a line in the history with who did it, and word of a new day or
// new hours for the customer's email. An order from before the feature gets its row here. The route
// checks it under the order's lock (src/api/admin/orders/[id]/delivery).
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { emitEventStep } from "@medusajs/medusa/core-flows";
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  DAY_SET,
  type DeliveryPlan,
  DETAILS_SET,
  isNewSlot,
  planOf,
  type PlanRecord,
  planText,
  recordOf,
} from "../../lib/delivery-plan";
import { dropProgress, progressService, startProgress } from "../../lib/order-progress";
import { type OrderRecord, readOrder } from "../../lib/order-view";
import { recordChangesStep } from "../team-change";

/** Emitted when an order gets a delivery day, or its day or hours change (contracts/emails.md). */
export const DELIVERY_PLANNED = "casamia.delivery.planned";
export interface DeliveryPlanned {
  /** The order's. */
  id: string;
  /** The history's line for it: one email for each. */
  change_id: string;
}

export interface PlanDeliveryInput {
  order_id: string;
  before: DeliveryPlan | null;
  /** Null removes it. */
  after: DeliveryPlan | null;
  /** The team member who does it (their user id). */
  by: string;
}

interface Undo {
  id: string;
  orderId: string;
  /** What the row was, or null when this made it. */
  before: PlanRecord | null;
}

async function setPlan(
  container: MedusaContainer,
  { order_id, after }: Pick<PlanDeliveryInput, "order_id" | "after">,
): Promise<Undo> {
  const order = (await readOrder(container, order_id)) as OrderRecord;
  const row = order.order_progress ?? null;
  if (row === null) {
    const id = await startProgress(container, order, recordOf(after));
    return { id, orderId: order_id, before: null };
  }
  await progressService(container).updateOrderProgresses({ id: row.id, ...recordOf(after) });
  return { id: row.id, orderId: order_id, before: recordOf(planOf(row)) };
}

const setPlanStep = createStep(
  "set-delivery-plan",
  async (input: Pick<PlanDeliveryInput, "order_id" | "after">, { container }) =>
    new StepResponse(null, await setPlan(container, input)),
  // Medusa undoes a step that failed itself too, with nothing to put back.
  async (undo, { container }) => {
    if (undo === undefined) return;
    if (undo.before === null) {
      await dropProgress(container, undo);
      return;
    }
    await progressService(container).updateOrderProgresses({ id: undo.id, ...undo.before });
  },
);

export const planDeliveryWorkflow = createWorkflow("plan-delivery", (input: PlanDeliveryInput) => {
  setPlanStep(input);
  const lines = recordChangesStep(
    transform({ input }, ({ input: { order_id, before, after, by } }) => [
      isNewSlot(before, after)
        ? {
            ...{ what: "order" as const, about: order_id, action: DAY_SET, by },
            ...{ from: planText(before), to: planText(after) },
          }
        : { what: "order" as const, about: order_id, action: DETAILS_SET, by },
    ]),
  );
  when("the-customer-is-told", { input }, ({ input: { before, after } }) => {
    return after !== null && isNewSlot(before, after);
  }).then(() => {
    emitEventStep({
      eventName: DELIVERY_PLANNED,
      data: transform({ input, lines }, ({ input, lines }) => ({
        id: input.order_id,
        change_id: lines[0]?.id,
      })),
    });
  });
  return new WorkflowResponse(null);
});
