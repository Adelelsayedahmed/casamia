// Returns, as the store's and the back office's routes ask for them (feature 005, FR-036 to FR-040,
// contracts/store-api.md "Orders", contracts/admin-api.md "Returns"). Each change is checked again
// under the order's lock, so asked twice, or by two people, it is made once.
import type { MedusaContainer } from "@medusajs/framework/types";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { Condition, ReturnItem } from "../modules/return-request/values";
import {
  answerReturnWorkflow,
  askReturnWorkflow,
  receiveReturnWorkflow,
  type Restocked,
  settleReturnWorkflow,
} from "../workflows/return-request";
import { type AddedRefund, sendRefunds } from "../workflows/refund";
import { type Refusal, refuse } from "./bag-answers";
import { underOrderLock } from "./order-lock";
import { refundOnReturning } from "./order-money";
import { moneyOf } from "./order-payments";
import { toldOf } from "./order-progress";
import { movedSince, onlinePaid } from "./order-refunds";
import {
  type Asked,
  type AskedBy,
  deliveryPaidOn,
  quoteFor,
  type ReturnRecord,
} from "./order-returns";
import type { Told } from "./order-stages";
import { type OrderRecord, orderTotals, orderView, readOrder } from "./order-view";
import { deliveryIn } from "./return-rules";

type Request = Pick<MedusaRequest, "scope" | "locale">;
interface Body extends Asked {
  explanation: string | null;
}

/** What would come back, for the page and for the team's form; the order was found just now. */
export async function quoteReturn(
  { scope }: Pick<MedusaRequest, "scope">,
  res: MedusaResponse,
  orderId: string,
  asked: Asked,
  by: AskedBy = "customer",
): Promise<void> {
  const quote = await quoteFor(scope, (await readOrder(scope, orderId)) as OrderRecord, asked, by);
  if (quote === null) {
    refuse(res, "not_returnable");
    return;
  }
  res.json(quote.offer);
}

/** Writes the request on the order, for its customer (`by` null) or the team. */
async function writeReturn(
  container: MedusaContainer,
  orderId: string,
  { items, backBy, explanation }: Body,
  { by, expected }: { by: string | null; expected?: number },
): Promise<[Refusal, object?] | null> {
  return underOrderLock(container, orderId, async (): Promise<[Refusal, object?] | null> => {
    const order = (await readOrder(container, orderId)) as OrderRecord;
    const priced = await quoteFor(
      container,
      order,
      { items, backBy },
      by === null ? "customer" : "team",
    );
    if (priced === null) return ["not_returnable"];
    const { offer: quote } = priced;
    // A fee, or another return, changed it since the page showed it: never less than they were told.
    if (expected !== undefined && quote.offered !== expected) return ["refund_changed", { quote }];
    await askReturnWorkflow(container).run({
      input: {
        ...{ order_id: orderId, by },
        request: {
          items: priced.items.map((item) => ({ ...item, condition: null, sellAgain: null })),
          explanation,
          back_by: backBy,
          trip_fee: quote.tripFee,
          offered: quote.offered,
          delivery: quote.delivery,
        },
      },
    });
    return null;
  });
}

/** The customer asks; their right to the order is already checked. Answers the order's page (201). */
export async function askReturn(
  req: Request,
  res: MedusaResponse,
  orderId: string,
  { expectedRefund, ...body }: Body & { expectedRefund: number },
): Promise<void> {
  const refused = await writeReturn(req.scope, orderId, body, {
    by: null,
    expected: expectedRefund,
  });
  if (refused !== null) {
    refuse(res, ...refused);
    return;
  }
  const order = (await readOrder(req.scope, orderId)) as OrderRecord;
  res.status(201).json(await orderView(req.scope, order, req.locale));
}

/** The team starts one by hand, for a customer who called: accepted at once. */
export const startReturn = (
  container: MedusaContainer,
  orderId: string,
  body: Body,
  by: string,
): Promise<[Refusal, object?] | null> => writeReturn(container, orderId, body, { by });

/** Runs a change on a return under its order's lock, once both are found. */
async function changing<T>(
  container: MedusaContainer,
  id: string,
  change: (order: OrderRecord, request: ReturnRecord) => Promise<T>,
): Promise<{ orderId: string; done: T } | null> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "return_request",
    fields: ["order.id"],
    filters: { id },
  });
  const orderId = (data as { order?: { id: string } | null }[])[0]?.order?.id;
  if (orderId === undefined) return null;
  const done = await underOrderLock(container, orderId, async () => {
    const order = (await readOrder(container, orderId)) as OrderRecord;
    return change(order, order.return_requests.find((one) => one.id === id) as ReturnRecord);
  });
  return { orderId, done };
}

export type Outcome = { orderId: string } | { refused: Refusal };
const outcomeOf = (made: { orderId: string; done: Refusal | null } | null): Outcome => {
  if (made === null) return { refused: "no_return" };
  return made.done === null ? { orderId: made.orderId } : { refused: made.done };
};

/**
 * Accepts it (`answer` null), or declines it with the team's reason; one accepted can be declined
 * until its pieces are back, as when they never come.
 */
export const answerReturn = async (
  container: MedusaContainer,
  id: string,
  answer: string | null,
  by: string,
): Promise<Outcome> =>
  outcomeOf(
    await changing(container, id, async (order, request): Promise<Refusal | null> => {
      const { status: from } = request;
      if (from !== "sent" && (from !== "accepted" || answer === null)) return "return_answered";
      await answerReturnWorkflow(container).run({
        input: { ...{ id, order_id: order.id }, ...{ from, answer, by } },
      });
      return null;
    }),
  );

/** How a piece came back, and whether it can be sold again. */
export interface CameBack {
  lineId: string;
  condition: Condition;
  sellAgain: boolean;
}

/** The stock of the pieces to sell again; none for a choice deleted, or not counted, since. */
async function stockOf(
  container: MedusaContainer,
  order: OrderRecord,
  items: ReturnItem[],
): Promise<Restocked[]> {
  const variantOf = (lineId: string) =>
    (order.items.find(({ id }) => id === lineId) as OrderRecord["items"][number]).variant_id;
  const again = items.filter(({ sellAgain }) => sellAgain === true);
  if (again.length === 0) return [];
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product_variant",
    fields: [
      "id",
      "inventory_items.required_quantity",
      "inventory_items.inventory.id",
      "inventory_items.inventory.location_levels.location_id",
    ],
    filters: { id: [...new Set(again.map(({ lineId }) => variantOf(lineId)))] },
  });
  interface Counted {
    id: string;
    inventory_items: {
      required_quantity: number;
      inventory: { id: string; location_levels: { location_id: string }[] };
    }[];
  }
  const variants = new Map((data as unknown as Counted[]).map((variant) => [variant.id, variant]));
  return again.flatMap(({ lineId, quantity }) =>
    (variants.get(variantOf(lineId))?.inventory_items ?? []).flatMap(
      ({ required_quantity, inventory }) =>
        // The shop keeps its stock in one place, the Workshop.
        inventory.location_levels.slice(0, 1).map(({ location_id }) => ({
          inventory_item_id: inventory.id,
          location_id,
          adjustment: quantity * required_quantity,
        })),
    ),
  );
}

/** Its pieces are back (FR-037, FR-040): each with its condition, and into the stock if sold again. */
export const receiveReturn = async (
  container: MedusaContainer,
  id: string,
  back: CameBack[],
  by: string,
): Promise<Outcome> =>
  outcomeOf(
    await changing(container, id, async (order, request): Promise<Refusal | null> => {
      if (request.status !== "accepted") return "return_not_accepted";
      const told = await toldOf(container, order);
      // Each piece of the return, once; one made for them is never sold as new.
      const known = back.every(({ lineId, sellAgain }) => {
        const asked = request.items.some((item) => item.lineId === lineId);
        return asked && !(sellAgain && (told.get(lineId) as Told).madeToOrder);
      });
      const cameBack = new Map(back.map((piece) => [piece.lineId, piece]));
      if (!known || cameBack.size !== back.length || back.length !== request.items.length) {
        return "invalid";
      }
      const items = request.items.map((item) => ({ ...item, ...cameBack.get(item.lineId) }));
      await receiveReturnWorkflow(container).run({
        input: {
          ...{ id, order_id: order.id, items, by },
          restock: await stockOf(container, order, items),
          toRefund: request.offered > 0,
        },
      });
      return null;
    }),
  );

/** The order's money as the Owner saw it. */
interface SeenMoney {
  goneBack: number;
  owedBack: number;
  stillToPay: number;
}

/**
 * The Owner settles it at `amount` (contracts/money.md "A return's amount", rules 5 and 6): the order
 * costs that much less, and what was then paid too much goes back the way it came, online money first.
 * Only while the money is as they saw it. The refunds through Paymob are sent once the lock is free.
 * How much of it is the first delivery's fee is kept, so that no other return gives it back again.
 */
export async function settleReturn(
  container: MedusaContainer,
  id: string,
  { amount, seen }: { amount: number; seen: SeenMoney },
  by: string,
): Promise<Outcome> {
  const made = await changing(
    container,
    id,
    async (order, request): Promise<Refusal | AddedRefund[]> => {
      if (request.status !== "received") return "return_not_received";
      const money = moneyOf(order, orderTotals(order).total);
      // A payment written down since would change how it goes back, and how much.
      if (movedSince(money, seen) || money.stillToPay !== seen.stillToPay) return "money_moved";
      if (amount > money.costs) return "return_too_much";
      const { paymob, bankTransfer } = refundOnReturning({
        money,
        amount,
        online: onlinePaid(order),
      });
      const back = [
        ...paymob.map((payment) => ({ amount: payment.amount, payment_id: payment.id })),
        ...(bankTransfer === 0 ? [] : [{ amount: bankTransfer, payment_id: null }]),
      ];
      const { result } = await settleReturnWorkflow(container).run({
        input: {
          ...{ id, order_id: order.id, amount, by },
          delivery: deliveryIn(amount, {
            request,
            others: order.return_requests.filter((one) => one !== request),
            deliveryPaid: deliveryPaidOn(order),
          }),
          refunds: back.map((refund) => ({
            ...{ ...refund, reason: "returned" as const },
            ...{ return_id: id, created_by: by },
          })),
        },
      });
      return result;
    },
  );
  if (made === null) return { refused: "no_return" };
  if (typeof made.done === "string") return { refused: made.done };
  await sendRefunds(container, made.orderId, made.done);
  return { orderId: made.orderId };
}
