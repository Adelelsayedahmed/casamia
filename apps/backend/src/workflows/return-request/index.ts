// Returns (feature 005, data-model.md D42, FR-036 to FR-040): asked for by the customer, or started by
// the team; accepted or declined; received, with what can be sold again back in stock; and settled by
// the Owner, which lowers what the order costs and writes feature 004's refunds. The routes check each
// one under the order's lock first (lib/returns.ts). Each step puts back what it did when a later one
// fails; Medusa also undoes a step that failed itself, with nothing to put back. The events go out
// once the workflow has finished. Money code: 100% coverage (constitution V).
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { createRemoteLinkStep, emitEventStep } from "@medusajs/medusa/core-flows";
import { RETURN_REQUEST_MODULE } from "../../modules/return-request";
import type ReturnRequestModuleService from "../../modules/return-request/service";
import type { BackBy, ReturnItem, ReturnStatus } from "../../modules/return-request/values";
import { TRIES } from "../event-tries";
import { type AddedRefund, addRefunds, dropRefunds, type NewRefund } from "../refund";
import { type Change, recordChangesStep } from "../team-change";

/** The customer asked for one: the team is told (contracts/emails.md). */
export const RETURN_ASKED = "casamia.return.asked";
/** The team accepted or declined one, or started it by hand: the customer is told. */
export const RETURN_ANSWERED = "casamia.return.answered";
/** Its pieces are back, with something to refund: the Owner is told. */
export const RETURN_RECEIVED = "casamia.return.received";

export const returnService = (container: MedusaContainer) =>
  container.resolve<ReturnRequestModuleService>(RETURN_REQUEST_MODULE);

/** A list goes into its column as it is; Medusa's type for one is an object. */
const asJson = (items: ReturnItem[]) => items as unknown as Record<string, unknown>;

export interface NewReturn {
  items: ReturnItem[];
  explanation: string | null;
  back_by: BackBy;
  trip_fee: number;
  offered: number;
}

const createReturnStep = createStep(
  "create-return",
  async (
    { request, by }: { order_id: string; request: NewReturn; by: string | null },
    { container },
  ) => {
    const { id } = await returnService(container).createReturnRequests({
      ...request,
      items: asJson(request.items),
      ...(by === null
        ? { asked_by: "customer", status: "sent" }
        : { asked_by: "team", status: "accepted" }),
    });
    return new StepResponse(id, id);
  },
  async (id, { container }) => {
    if (id === undefined) return;
    await returnService(container).deleteReturnRequests(id);
  },
);

/** A return asked for by the customer (`by` null), or started by the team, accepted at once. */
export const askReturnWorkflow = createWorkflow(
  "ask-return",
  (input: { order_id: string; request: NewReturn; by: string | null }) => {
    const id = createReturnStep(input);
    createRemoteLinkStep(
      transform({ input, id }, ({ input, id }) => [
        {
          [Modules.ORDER]: { order_id: input.order_id },
          [RETURN_REQUEST_MODULE]: { return_request_id: id },
        },
      ]),
    );
    when("the-team-started-it", { input }, ({ input }) => input.by !== null).then(() => {
      recordChangesStep(
        transform({ input, id }, ({ input: { by }, id }): Change[] => [
          { what: "return", about: id, action: "added", to: "accepted", by },
        ]),
      );
    });
    emitEventStep({
      options: TRIES,
      eventName: transform({ input }, ({ input }) =>
        input.by === null ? RETURN_ASKED : RETURN_ANSWERED,
      ),
      data: transform({ input, id }, ({ input, id }) => ({ id, order_id: input.order_id })),
    });
    return new WorkflowResponse(id);
  },
);

/** What changes on a return. */
interface Changed {
  status: ReturnStatus;
  answer?: string | null;
  items?: ReturnItem[];
  received_at?: Date | null;
  amount?: number | null;
}

const setReturnStep = createStep(
  "set-return",
  async ({ id, to }: { id: string; to: Changed }, { container }) => {
    const returns = returnService(container);
    const { status, answer, items, received_at, amount } = await returns.retrieveReturnRequest(id);
    const write = ({ items, ...rest }: Changed) => ({
      ...{ id, ...rest },
      ...(items === undefined ? {} : { items: asJson(items) }),
    });
    await returns.updateReturnRequests(write(to));
    const before = { answer, received_at, amount, items: items as unknown as ReturnItem[] };
    return new StepResponse(null, write({ status, ...before }));
  },
  async (before, { container }) => {
    if (before === undefined) return;
    await returnService(container).updateReturnRequests(before);
  },
);

export interface AnswerReturnInput {
  id: string;
  order_id: string;
  /** The team's reason when it is declined; null when it is accepted. */
  answer: string | null;
  by: string;
}

/** The team accepts it, or declines it with a reason. */
export const answerReturnWorkflow = createWorkflow("answer-return", (input: AnswerReturnInput) => {
  const status = transform({ input }, ({ input }) =>
    input.answer === null ? ("accepted" as const) : ("declined" as const),
  );
  setReturnStep(
    transform({ input, status }, ({ input: { id, answer }, status }) => ({
      ...{ id, to: { status, answer } },
    })),
  );
  recordChangesStep(
    transform({ input, status }, ({ input: { id, by }, status }): Change[] => [
      { what: "return", about: id, action: status, from: "sent", to: status, by },
    ]),
  );
  emitEventStep({
    options: TRIES,
    eventName: RETURN_ANSWERED,
    data: transform({ input }, ({ input: { id, order_id } }) => ({ id, order_id })),
  });
  return new WorkflowResponse(null);
});

/** Pieces going back into the stock. */
export interface Restocked {
  inventoryItemId: string;
  locationId: string;
  adjustment: number;
}

const restockStep = createStep(
  "restock-returned",
  async (pieces: Restocked[], { container }) => {
    const inventory = container.resolve(Modules.INVENTORY);
    if (pieces.length > 0) await inventory.adjustInventory(pieces);
    return new StepResponse(null, pieces);
  },
  async (pieces, { container }) => {
    if (pieces === undefined || pieces.length === 0) return;
    await container
      .resolve(Modules.INVENTORY)
      .adjustInventory(pieces.map((piece) => ({ ...piece, adjustment: -piece.adjustment })));
  },
);

export interface ReceiveReturnInput {
  id: string;
  order_id: string;
  /** The pieces with their condition, and whether each can be sold again. */
  items: ReturnItem[];
  restock: Restocked[];
  /** There is something to refund for it. */
  toRefund: boolean;
  by: string;
}

/** Its pieces are back: their condition is kept, and those to sell again go back into the stock. */
export const receiveReturnWorkflow = createWorkflow(
  "receive-return",
  (input: ReceiveReturnInput) => {
    setReturnStep(
      transform({ input }, ({ input: { id, items } }) => ({
        ...{ id, to: { status: "received" as const, items, received_at: new Date() } },
      })),
    );
    restockStep(input.restock);
    recordChangesStep(
      transform({ input }, ({ input: { id, by } }): Change[] => [
        { what: "return", about: id, action: "received", from: "accepted", to: "received", by },
      ]),
    );
    when("something-to-refund", { input }, ({ input }) => input.toRefund).then(() => {
      emitEventStep({
        options: TRIES,
        eventName: RETURN_RECEIVED,
        data: transform({ input }, ({ input: { id, order_id } }) => ({ id, order_id })),
      });
    });
    return new WorkflowResponse(null);
  },
);

/** Refunds written on the order; none when it only lowered what was still to pay. */
async function writeRefunds(
  container: MedusaContainer,
  { order_id, refunds }: { order_id: string; refunds: NewRefund[] },
): Promise<AddedRefund[]> {
  return refunds.length === 0 ? [] : addRefunds(container, order_id, refunds);
}

const refundReturnStep = createStep(
  "refund-return",
  async (input: { order_id: string; refunds: NewRefund[] }, { container }) => {
    const added = await writeRefunds(container, input);
    return new StepResponse(added, { orderId: input.order_id, ids: added.map(({ id }) => id) });
  },
  async (added, { container }) => {
    if (added === undefined || added.ids.length === 0) return;
    await dropRefunds(container, added.orderId, added.ids);
  },
);

export interface SettleReturnInput {
  id: string;
  order_id: string;
  /** What the order costs less from now on. */
  amount: number;
  /** What goes back to the customer for it, if anything. */
  refunds: NewRefund[];
  by: string;
}

/**
 * The Owner settles it: the order costs that much less, and the refunds are written on it. Answers
 * them, for the caller to send once the order's lock is free.
 */
export const settleReturnWorkflow = createWorkflow("settle-return", (input: SettleReturnInput) => {
  setReturnStep(
    transform({ input }, ({ input: { id, amount } }) => ({
      ...{ id, to: { status: "refunded" as const, amount } },
    })),
  );
  const refunds = refundReturnStep(input);
  recordChangesStep(
    transform({ input }, ({ input: { id, amount, by } }): Change[] => [
      { what: "return", about: id, action: "refunded", from: "received", to: String(amount), by },
    ]),
  );
  return new WorkflowResponse(refunds);
});
