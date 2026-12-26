// Moving an order to another stage (feature 005, FR-001 to FR-003, contracts/admin-api.md "Stages"): the
// stage on its row, a line in the history with who did it, and word of a stage it goes on to, for the
// customer's email. An order from before this feature gets its row here. The route checks the move
// under the order's lock (src/api/admin/orders/[id]/stage).
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { emitEventStep } from "@medusajs/medusa/core-flows";
import { dropProgress, progressService, startProgress } from "../../lib/order-progress";
import { isForward, type Stage } from "../../lib/order-stages";
import { type OrderRecord, readOrder } from "../../lib/order-view";
import { recordChangesStep } from "../team-change";

/** Emitted when an order goes on to its next stage (contracts/emails.md). */
export const ORDER_MOVED = "casamia.order.moved";

export interface MoveOrderInput {
  order_id: string;
  from: Stage;
  to: Stage;
  /** The team member who moves it (their user id). */
  by: string;
}

interface Undo {
  id: string;
  /** What the row was, or null when the move made it. */
  before: { stage: Stage; production_started: boolean } | null;
  orderId: string;
}

async function setStage(
  container: MedusaContainer,
  { order_id, to }: Pick<MoveOrderInput, "order_id" | "to">,
): Promise<Undo> {
  const order = (await readOrder(container, order_id)) as OrderRecord;
  const row = order.order_progress ?? null;
  const production_started = row?.production_started === true || to === "in_production";
  if (row === null) {
    const id = await startProgress(container, order, { stage: to, production_started });
    return { id, before: null, orderId: order_id };
  }
  await progressService(container).updateOrderProgresses({
    id: row.id,
    stage: to,
    production_started,
  });
  return {
    id: row.id,
    before: { stage: row.stage, production_started: row.production_started },
    orderId: order_id,
  };
}

const setStageStep = createStep(
  "set-order-stage",
  async (input: Pick<MoveOrderInput, "order_id" | "to">, { container }) =>
    new StepResponse(null, await setStage(container, input)),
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

export const moveOrderWorkflow = createWorkflow("move-order", (input: MoveOrderInput) => {
  setStageStep(input);
  recordChangesStep(
    transform({ input }, ({ input: { order_id, from, to, by } }) => [
      { what: "order" as const, about: order_id, action: "stage", from, to, by },
    ]),
  );
  when("goes-on", { input }, ({ input }) => isForward(input.from, input.to)).then(() => {
    emitEventStep({
      eventName: ORDER_MOVED,
      data: transform({ input }, ({ input }) => ({ id: input.order_id, stage: input.to })),
    });
  });
  return new WorkflowResponse(null);
});
