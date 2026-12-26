// The Returns page (feature 005, FR-037, FR-040, contracts/admin-api.md "Returns"): the returns that are
// not over, those waiting for the team's answer first, then those whose refund is due, the soonest
// first, then those whose pieces are on their way; or the ones of one status, the newest first.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { ReturnStatus } from "../modules/return-request/values";
import { returnService } from "../workflows/return-request";
import { dueOf, type ReturnRecord } from "./order-returns";
import { type OrderRecord, readOrders } from "./order-view";
import { type PieceOrdered, pieceOrdered, readPieces } from "./piece-ordered";

/** Waiting for the team, in the page's order. */
const OPEN: ReturnStatus[] = ["sent", "received", "accepted"];

export interface ListedReturn {
  id: string;
  status: ReturnStatus;
  order: { id: string; number: number; name: string };
  pieces: (PieceOrdered & Pick<ReturnRecord["items"][number], "reason">)[];
  askedAt: string;
  offered: number;
  /** The day its refund is due, once its pieces are back; null before, or with nothing to refund. */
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
  // Those not over are few, and read whole: their order is the page's own.
  const filters = { status: status === undefined ? OPEN : [status] };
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
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "return_request",
    fields: ["id", "order.id"],
    filters: { id: page.map(({ id }) => id) },
  });
  // Each is linked to its order when it is made.
  const linked = data as unknown as { id: string; order: { id: string } }[];
  const orderIds = new Map(linked.map(({ id, order }) => [id, order.id]));
  const orders = await readOrders(container, { id: [...new Set(orderIds.values())] });
  const pieces = await readPieces(
    container,
    orders.flatMap((order) => order.items),
  );
  const returns = page.map((request): ListedReturn => {
    const order = orders.find(({ id }) => id === orderIds.get(request.id)) as OrderRecord;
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
      refundDue: dueOf(request),
    };
  });
  return { returns, count };
}
