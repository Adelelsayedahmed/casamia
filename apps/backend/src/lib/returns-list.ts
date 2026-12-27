// The Returns page (feature 005, FR-037, FR-040, contracts/admin-api.md "Returns"): the returns that are
// not over, those waiting for the team's answer first, then those whose refund is due, the soonest
// first, then those settled whose money is not sent yet, then those whose pieces are on their way; or
// the ones of one status, the newest first. One is closed ("refunded") once its money is sent.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { ReturnStatus } from "../modules/return-request/values";
import { refundService } from "../workflows/refund";
import { returnService } from "../workflows/return-request";
import { dueOf, onItsWay, type ReturnRecord } from "./order-returns";
import { type OrderRecord, readOrders } from "./order-view";
import { type PieceOrdered, pieceOrdered, readPieces } from "./piece-ordered";

/** Waiting for the team, in the page's order; one settled only until its money is sent. */
const OPEN: ReturnStatus[] = ["sent", "received", "refunded", "accepted"];

/** The orders of these returns: each is linked to its own when it is made. */
async function ordersOf(
  container: MedusaContainer,
  ids: string[],
): Promise<(id: string) => OrderRecord> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "return_request",
    fields: ["id", "order.id"],
    filters: { id: ids },
  });
  const linked = data as unknown as { id: string; order: { id: string } }[];
  const orderIds = new Map(linked.map(({ id, order }) => [id, order.id]));
  const orders = await readOrders(container, { id: [...new Set(orderIds.values())] });
  return (returnId) => orders.find(({ id }) => id === orderIds.get(returnId)) as OrderRecord;
}

/** The returns settled whose money is not all sent: a transfer to make, or Paymob's part refused. */
async function notSentYet(container: MedusaContainer): Promise<string[]> {
  const refunds = await refundService(container).listOrderRefunds(
    { return_id: { $ne: null }, status: { $ne: "sent" } },
    { take: null, select: ["id", "return_id"] },
  );
  const ids = [...new Set(refunds.map(({ return_id }) => return_id as string))];
  if (ids.length === 0) return [];
  const orderOf = await ordersOf(container, ids);
  // One Paymob refused may have been made good since, by a transfer.
  return ids.filter((id) => onItsWay(orderOf(id), id) > 0);
}

export interface ListedReturn {
  id: string;
  status: ReturnStatus;
  order: { id: string; number: number; name: string };
  pieces: (PieceOrdered & Pick<ReturnRecord["items"][number], "reason">)[];
  askedAt: string;
  offered: number;
  /** The day its refund is due, from when its pieces are back until it is sent; else null. */
  refundDue: string | null;
}

interface Asked {
  status?: ReturnStatus | undefined;
  limit: number;
  offset: number;
}

export async function returnsList(
  container: MedusaContainer,
  { status, limit, offset }: Asked,
): Promise<{ returns: ListedReturn[]; count: number }> {
  const service = returnService(container);
  const notSent = await notSentYet(container);
  // Those not over are few, and read whole: their order is the page's own.
  const filters =
    status === undefined
      ? { $or: [{ status: OPEN.filter((one) => one !== "refunded") }, { id: notSent }] }
      : { status, id: { $nin: notSent } };
  const [rows, count] = await service.listAndCountReturnRequests(
    filters,
    status === undefined
      ? { take: null, order: { created_at: "ASC", id: "ASC" } }
      : { take: limit, skip: offset, order: { created_at: "DESC", id: "DESC" } },
  );
  const waiting = rows as unknown as ReturnRecord[];
  const page =
    status === undefined
      ? waiting
          .toSorted(
            (a, b) =>
              OPEN.indexOf(a.status) - OPEN.indexOf(b.status) ||
              (a.received_at === null || b.received_at === null
                ? 0
                : new Date(a.received_at).getTime() - new Date(b.received_at).getTime()),
          )
          .slice(offset, offset + limit)
      : waiting;
  if (page.length === 0) return { returns: [], count };
  const orderOf = await ordersOf(
    container,
    page.map(({ id }) => id),
  );
  const pieces = await readPieces(
    container,
    page.flatMap(({ id }) => orderOf(id).items),
  );
  const returns = page.map((request): ListedReturn => {
    const order = orderOf(request.id);
    return {
      id: request.id,
      status: request.status,
      order: {
        id: order.id,
        number: order.display_id,
        name: order.shipping_address.first_name as string,
      },
      pieces: request.items.map(({ lineId, quantity, reason }) => {
        const item = order.items.find(({ id }) => id === lineId) as OrderRecord["items"][number];
        return { ...pieceOrdered({ ...item, quantity }, pieces), reason };
      }),
      askedAt: new Date(request.created_at).toISOString(),
      offered: request.offered,
      refundDue: dueOf(request, onItsWay(order, request.id)),
    };
  });
  return { returns, count };
}
