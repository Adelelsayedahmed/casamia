// The orders at one stage, or the late ones (feature 005, FR-006), for the page above Medusa's orders
// list. Read with one SQL query, as Medusa's own query can't filter orders by a linked record: an
// order's stage is its row's (data-model.md D37), Placed when it has none, and Medusa's own once it
// is cancelled or delivered. Nothing is written here.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { egyptDay } from "./egypt-days";
import type { ShownStage } from "./order-stages";
import { type OrderRecord, orderTotals, readOrders } from "./order-view";

/** An order the team marked delivered. */
const DELIVERED = `exists (
        select 1 from order_fulfillment link
        join fulfillment f on f.id = link.fulfillment_id
        where link.order_id = o.id and link.deleted_at is null
          and f.delivered_at is not null and f.canceled_at is null
      )`;

/** Kept as they are read, so that "delivered" is looked up once for each order, not for each count. */
const STAGED = (which = "true") => `with staged as materialized (
  select o.id, o.display_id, p.due_day,
    case
      when o.status = 'canceled' then 'cancelled'
      when ${DELIVERED} then 'delivered'
      else coalesce(p.stage, 'placed')
    end as stage
  from "order" o
  left join order_order_order_progress_order_progress way
    on way.order_id = o.id and way.deleted_at is null
  left join order_progress p on p.id = way.order_progress_id and p.deleted_at is null
  where o.deleted_at is null and o.is_draft_order = false and ${which}
)`;

/** Most orders have ended: they are left out before anything else is read of them. */
const OPEN = `o.status <> 'canceled' and not ${DELIVERED}`;

/** As lib/order-stages.ts isLate. */
const LATE = `(due_day < :today and stage in ('placed', 'in_production', 'quality_check'))`;

export interface StagedOrder {
  id: string;
  number: number;
  name: string;
  stage: ShownStage;
  dueDay: string | null;
  late: boolean;
  total: number;
}

interface Row {
  id: string;
  stage: ShownStage;
  due_day: string | null;
  late: boolean;
}

interface Asked {
  stage?: ShownStage | undefined;
  late?: boolean | undefined;
  limit: number;
  offset: number;
}

/** A page of them: late ones by their due day, the others newest first, and how many there are. */
export async function ordersByStage(
  container: MedusaContainer,
  { stage, late, limit, offset }: Asked,
): Promise<{ orders: StagedOrder[]; count: number }> {
  const sql = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const wanted = [
    ...(stage === undefined ? [] : ["stage = :stage"]),
    ...(late === true ? [LATE] : []),
  ];
  const from = `from staged ${wanted.length === 0 ? "" : `where ${wanted.join(" and ")}`}`;
  const values = { today: egyptDay(new Date()), stage: stage ?? null, limit, offset };
  const { rows } = await sql.raw<{ rows: Row[] }>(
    `${STAGED()} select id, stage, due_day, coalesce(${LATE}, false) as late ${from}
     order by ${late === true ? "due_day, display_id" : "display_id desc"} limit :limit offset :offset`,
    values,
  );
  const { rows: counted } = await sql.raw<{ rows: [{ count: number }] }>(
    `${STAGED()} select count(*)::int as count ${from}`,
    values,
  );
  const orders = new Map(
    (rows.length === 0 ? [] : await readOrders(container, { id: rows.map(({ id }) => id) })).map(
      (order) => [order.id, order],
    ),
  );
  return {
    orders: rows.map((row) => {
      const order = orders.get(row.id) as OrderRecord;
      return {
        id: row.id,
        number: order.display_id,
        name: order.shipping_address.first_name as string,
        stage: row.stage,
        dueDay: row.due_day,
        late: row.late,
        total: orderTotals(order).total,
      };
    }),
    count: counted[0].count,
  };
}

export type OpenCounts = Record<
  "placed" | "in_production" | "quality_check" | "ready" | "late",
  number
>;

/** How many orders are at each stage that still needs work, and how many of them are late. */
export async function openCounts(container: MedusaContainer): Promise<OpenCounts> {
  const { rows } = await container
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)
    .raw<{ rows: [OpenCounts] }>(
      `${STAGED(OPEN)} select
        count(*) filter (where stage = 'placed')::int as placed,
        count(*) filter (where stage = 'in_production')::int as in_production,
        count(*) filter (where stage = 'quality_check')::int as quality_check,
        count(*) filter (where stage = 'ready')::int as ready,
        count(*) filter (where ${LATE})::int as late
       from staged`,
      { today: egyptDay(new Date()) },
    );
  return rows[0];
}
