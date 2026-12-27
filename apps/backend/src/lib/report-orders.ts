// The orders a report is worked out from (feature 005, FR-042, FR-043, research R11), read with one
// SQL query: Medusa's own takes about 2 ms an order, too slow for a month of 1,000, and can't look
// for a payment by its day. The query only chooses and reads: every amount is worked out from what it
// reads by the code of the order's own page (reports.ts). It chooses the orders placed or cancelled in
// the period, those with a payment or a refund in it, and any with money still to pay. Money code:
// 100% coverage (constitution V).
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { endOfEgyptDay, startOfEgyptDay } from "./egypt-days";
import type { OrderedOrder } from "./order-payments";
import type { ReturnRecord } from "./order-returns";
import { type Period, type Report, type ReportOrder, reportOf } from "./reports";

/** Tables, and which of their rows belong to the order `o`. */
type Rows = readonly [tables: string, belong: string];

// Medusa keeps a version of an order's pieces, fee and discounts for each change to it: the last one
// is what it costs.
const ITEMS: Rows = [
  "order_item i join order_line_item l on l.id = i.item_id",
  "i.order_id = o.id and i.version = o.version and i.deleted_at is null",
];
const DISCOUNTS: Rows = [
  "order_line_item_adjustment d",
  "d.item_id = i.item_id and d.version = i.version and d.deleted_at is null",
];
const FEES: Rows = [
  "order_shipping s join order_shipping_method m on m.id = s.shipping_method_id",
  "s.order_id = o.id and s.version = o.version and s.deleted_at is null",
];
const WAIVED: Rows = [
  "order_shipping_method_adjustment w",
  "w.shipping_method_id = m.id and w.version = s.version and w.deleted_at is null",
];
const COLLECTIONS: Rows = [
  "order_payment_collection k join payment_collection c on c.id = k.payment_collection_id",
  "k.order_id = o.id and k.deleted_at is null and c.deleted_at is null",
];
const PAYMENTS: Rows = ["payment p", "p.payment_collection_id = c.id and p.deleted_at is null"];
const CAPTURES: Rows = ["capture h", "h.payment_id = p.id and h.deleted_at is null"];
/** Medusa's own refunds: a payment removed as a mistake has one, marked so. */
const REMOVALS: Rows = ["refund f", "f.payment_id = p.id and f.deleted_at is null"];
const REFUNDS: Rows = [
  "order_order_order_refund_order_refund q join order_refund r on r.id = q.order_refund_id",
  "q.order_id = o.id and q.deleted_at is null and r.deleted_at is null",
];

/** Its returns; only a settled one has an amount. */
const RETURNS: Rows = [
  "order_order_return_request_return_request q join return_request t on t.id = q.return_request_id",
  "q.order_id = o.id and q.deleted_at is null and t.deleted_at is null",
];

/** Each payment the team asked for, with the collection it is paid in. */
const REQUESTS: Rows = [
  `order_order_payment_request_payment_request q
   join payment_request_payment_request_payment_payment_collection x
     on x.payment_request_id = q.payment_request_id`,
  "q.order_id = o.id and q.deleted_at is null and x.deleted_at is null",
];

/** What JSON says of a row: these columns, and what else it holds. */
const row = (table: string, columns: string, more: Record<string, string> = {}) =>
  `json_build_object(${[
    ...columns.split(" ").map((column) => `'${column}', ${table}.${column}`),
    ...Object.entries(more).map(([name, value]) => `'${name}', ${value}`),
  ].join(", ")})`;
/** The rows of an order as a list, empty when there are none. */
const list = (rows: Rows, each: string) =>
  `coalesce((select json_agg(${each}) from ${rows[0]} where ${rows[1]}), '[]')`;
/** The order each of these rows belongs to, with `value` beside it. */
const each = (value: string, rows: Rows[], only: string) =>
  `select o.id as order_id${value} from "order" o, ${rows.map(([tables]) => tables).join(", ")}
   where ${[...rows.map(([, belong]) => belong), only].join(" and ")}`;

/** An order as reports.ts takes it, its returns as they are kept. */
const FOUND = row("o", "id display_id status metadata created_at canceled_at", {
  name: "coalesce(nullif(trim(a.first_name), ''), o.email)",
  items: list(
    ITEMS,
    row("l", "id product_id thumbnail", {
      title: "coalesce(l.product_title, l.title)",
      quantity: "i.quantity",
      unit_price: "coalesce(i.unit_price, l.unit_price)",
      adjustments: list(DISCOUNTS, row("d", "code amount")),
    }),
  ),
  shipping_methods: list(
    FEES,
    row("m", "amount", { adjustments: list(WAIVED, row("w", "code amount")) }),
  ),
  payment_collections: list(
    COLLECTIONS,
    row("c", "id metadata", {
      payments: list(
        PAYMENTS,
        row("p", "id provider_id data created_at captured_at canceled_at", {
          captures: list(CAPTURES, row("h", "amount created_by")),
          refunds: list(REMOVALS, row("f", "id amount created_by created_at metadata")),
        }),
      ),
    }),
  ),
  order_refunds: list(REFUNDS, "to_json(r)"),
  return_requests: list(RETURNS, row("t", "status amount items")),
  payment_requests: list(
    REQUESTS,
    "json_build_object('payment_collection', json_build_object('id', x.payment_collection_id))",
  ),
});

const OPEN = "o.status <> 'canceled'";
const amount = (what: string) => `, ${what} as amount`;
/**
 * The orders that cost more than what is in hand of them (contracts/money.md, "Amounts"): what they
 * cost less their settled returns, less what was paid, and what was given back is not asked for again.
 * Only to choose them.
 */
const OWING = `select order_id from (
  ${[
    each(amount("i.quantity * coalesce(i.unit_price, l.unit_price)"), [ITEMS], OPEN),
    each(amount("-d.amount"), [ITEMS, DISCOUNTS], OPEN),
    each(
      amount("m.amount"),
      [FEES],
      `${OPEN} and not exists (select from ${WAIVED[0]} where ${WAIVED[1]})`,
    ),
    each(amount("-t.amount"), [RETURNS], `${OPEN} and t.amount is not null`),
    each(amount("-h.amount"), [COLLECTIONS, PAYMENTS, CAPTURES], OPEN),
    each(
      amount("f.amount"),
      [COLLECTIONS, PAYMENTS, REMOVALS],
      `${OPEN} and f.metadata->>'removed' = 'true'`,
    ),
    each(
      amount("r.amount"),
      [REFUNDS],
      `${OPEN} and r.status = 'sent' and r.reason <> 'given_back'`,
    ),
  ].join(" union all ")}
) owing group by order_id having sum(amount) > 0`;

const during = (moment: string) => `(${moment} >= :start and ${moment} < :end)`;
/** A payment recorded by hand has the day the team gave, one made online the moment Paymob says. */
const PAID = `p.captured_at is not null and (${during("p.captured_at")}
  or c.metadata->'recorded'->>'paid_on' between :from and :to
  or (p.data->>'paid_at' >= :startText and p.data->>'paid_at' < :endText))`;

const REPORTED = `with wanted as (
  select o.id as order_id from "order" o where ${during("o.created_at")} or ${during("o.canceled_at")}
  union ${each("", [COLLECTIONS, PAYMENTS], PAID)}
  union ${each("", [REFUNDS], `r.status = 'sent' and ${during("r.sent_at")}`)}
  union ${OWING}
)
select ${FOUND} as found
from "order" o left join order_address a on a.id = o.shipping_address_id
where o.id in (select order_id from wanted) and o.deleted_at is null and not o.is_draft_order`;

/** What the query answers of each order: all a report needs, the pieces that came back by return. */
type Found = Omit<ReportOrder, keyof OrderedOrder | "returned"> &
  Pick<
    OrderedOrder,
    "status" | "metadata" | "payment_collections" | "order_refunds" | "payment_requests"
  > & { return_requests: Pick<ReturnRecord, "status" | "amount" | "items">[] };

/** How many pieces of each line, by the line's id, came back in the order's settled returns. */
function returnedOf(returns: Found["return_requests"]): Record<string, number> {
  const returned: Record<string, number> = {};
  for (const { lineId, quantity } of returns
    .filter(({ status }) => status === "refunded")
    .flatMap(({ items }) => items)) {
    returned[lineId] = (returned[lineId] ?? 0) + quantity;
  }
  return returned;
}

/** Every order the report of a period counts, and every one with money still to pay. */
export async function reportOrders(
  container: MedusaContainer,
  { from, to }: Period,
): Promise<ReportOrder[]> {
  const [start, end] = [startOfEgyptDay(from), endOfEgyptDay(to)];
  const { rows } = await container
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)
    .transaction(async (sql) => {
      // With thousands of orders Postgres compiles a query this long first: 8 s, to save nothing.
      await sql.raw("set local jit = off");
      return sql.raw<{ rows: { found: Found }[] }>(REPORTED, {
        ...{ from, to, start, end },
        ...{ startText: start.toISOString(), endText: end.toISOString() },
      });
    });
  return rows.map(({ found }) => ({ ...found, returned: returnedOf(found.return_requests) }));
}

/** A product as the shop shows it now. */
interface ShownNow {
  id: string;
  title: string;
  thumbnail: string | null;
  images: { url: string }[];
}

/** The report of a period, its best sellers with the name and photo they have in the shop now. */
export async function readReport(container: MedusaContainer, period: Period): Promise<Report> {
  const report = reportOf(await reportOrders(container, period), period);
  if (report.notCounted.length > 0) {
    container
      .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
      .warn(
        `[reports] not counted, as their amounts can't be worked out: orders ${report.notCounted.map(({ number }) => number).join(", ")}`,
      );
  }
  const ids = report.bestSellers.flatMap(({ productId }) => productId ?? []);
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: ["id", "title", "thumbnail", "images.url"],
    filters: { id: ids },
  });
  const products = new Map((data as ShownNow[]).map((product) => [product.id, product]));
  return {
    ...report,
    bestSellers: report.bestSellers.map((piece) => {
      // A piece deleted since keeps what its orders said.
      const now = products.get(piece.productId as string);
      return {
        ...piece,
        name: now?.title ?? piece.name,
        photo: now?.thumbnail ?? now?.images[0]?.url ?? piece.photo,
      };
    }),
  };
}
