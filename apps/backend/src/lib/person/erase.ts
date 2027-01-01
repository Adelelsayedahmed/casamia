// Erasing a person (feature 006, FR-035, contracts/commands.md "person.sh", data-model.md "Erasing a
// person"): what need not be kept goes, and what must be kept, their orders and payments, loses the
// name, the contact details and the address. In one database transaction, which ends by looking for
// their email in every table: found anywhere, nothing is erased.
import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { databaseOf, type Transaction } from "../launch/clear-trial";
import { openFailures } from "../order-refunds";
import { moneyOf } from "../order-payments";
import { type OrderRecord, orderStatus, orderTotals, readOrders } from "../order-view";
import { holdOf, stillOpen } from "../payment-hold";
import { findTheirs, theirs } from "./theirs";

/** Why they can't be erased yet, with the numbers of the orders it is about. */
export interface NotYet {
  why: "team" | "on_its_way" | "return" | "refund" | "to_pay" | "paying";
  orders: number[];
}

export interface PersonPlan {
  notYet: NotYet[];
  /** What goes: how many of each. Those with none are left out. */
  goes: { what: string; count: number }[];
  /** What stays without their name, in the same way. */
  stays: { what: string; count: number }[];
  /** Bookings with no email, found by the mobile on the person's own things. */
  byMobile: { day: string; name: string }[];
  /** Orders with the same mobile under another email, which are not touched. */
  sameMobile: number[];
  /** What was found, to the last row; erasing does nothing when it has changed. */
  fingerprint: string;
}

/** What the back office shows where their name was. */
export const ERASED = "Erased customer";
/** The address of every kind there is without the person; the governorate stays, for the reports. */
const NO_ADDRESS = `first_name = '${ERASED}', last_name = null, company = null, address_1 = null,
  address_2 = null, city = null, postal_code = null, phone = '', metadata = null`;
/** What an order needs of its metadata: its language, the terms of its day, what a cancelled one keeps. */
const ORDER_KEEPS = "('locale', 'terms', 'cancel_kept')";
/** Paymob's own numbers stay, by which a payment is found there; the key to its page and the card go. */
const NO_CARD = `data = data || '{"client_secret": "erased"}'::jsonb
  || case when data->'card_last4' is null then '{}'::jsonb else '{"card_last4": ""}'::jsonb end`;
const ofOrder = (column: string, link: string) =>
  `id in (select ${column} from ${link} where ${theirs("order_id", "order")})`;

const onNothing = (table: string, owner: string) => `not exists (select 1 from "${owner}" o
  where "${table}".id in (o.shipping_address_id, o.billing_address_id))`;

/** What stays without the person: the table, what changes, which rows. */
const NAMELESS: [table: string, set: string, where: string][] = [
  [
    "order",
    `email = null, customer_id = null, metadata = (select jsonb_object_agg(key, value)
       from jsonb_each(metadata) where key in ${ORDER_KEEPS})`,
    theirs("id", "order"),
  ],
  ["order_address", `${NO_ADDRESS}, customer_id = null`, theirs("id", "order_address")],
  ["cart_address", `${NO_ADDRESS}, customer_id = null`, theirs("id", "cart_address")],
  [
    "fulfillment_address",
    NO_ADDRESS,
    `id in (select delivery_address_id from fulfillment where ${theirs("id", "fulfillment")})`,
  ],
  // An open bag is closed; the bag an order came from is part of it.
  [
    "cart",
    `email = null, customer_id = null, metadata = null,
     deleted_at = case when completed_at is null then coalesce(deleted_at, now()) else deleted_at end`,
    theirs("id", "cart"),
  ],
  // What is no longer theirs, but was first made with their email.
  ...["order", "order_address", "cart", "cart_address"].map((table): [string, string, string] => [
    table,
    "customer_id = null",
    theirs("customer_id", "customer"),
  ]),
  // The link a payment was asked with opens nothing any more, as the order's page.
  [
    "payment_request",
    "key_hash = 'closed:' || id",
    ofOrder("payment_request_id", "order_order_payment_request_payment_request"),
  ],
  // Words written by them or about them.
  [
    "cancel_request",
    "reason = null",
    ofOrder("cancel_request_id", "order_order_cancel_request_cancel_request"),
  ],
  [
    "return_request",
    "explanation = null, answer = null",
    ofOrder("return_request_id", "order_order_return_request_return_request"),
  ],
  [
    "order_progress",
    "delivery_note = null, courier_name = null, courier_link = null",
    ofOrder("order_progress_id", "order_order_order_progress_order_progress"),
  ],
  [
    "order_change",
    "description = null, internal_note = null, declined_reason = null, metadata = null",
    theirs("order_id", "order"),
  ],
  // An address or email changed in the back office is kept there, before and after.
  [
    "order_change_action",
    `internal_note = null, details = case when order_change_id in
       (select id from order_change where change_type = 'update_order')
       then jsonb_build_object('type', details->'type') else details end`,
    // And an order of someone else, which had this email until the team corrected it.
    `${theirs("order_id", "order")} or
     (details->>'type' = 'email' and lower(details->>'old') = (select email from their_email))`,
  ],
  [
    "payment_collection",
    "metadata = jsonb_set(metadata, '{recorded,note}', 'null')",
    `${theirs("id", "payment_collection")} and metadata->'recorded' is not null`,
  ],
  [
    "refund",
    "note = null",
    `payment_id in (select id from payment where ${theirs("payment_collection_id", "payment_collection")})`,
  ],
  [
    "payment",
    NO_CARD,
    `${theirs("payment_collection_id", "payment_collection")} and data->'client_secret' is not null`,
  ],
  [
    "payment_session",
    NO_CARD,
    `${theirs("payment_collection_id", "payment_collection")} and data->'client_secret' is not null`,
  ],
  [
    "payment_session",
    "context = '{}'",
    `${theirs("payment_collection_id", "payment_collection")} and context is not null`,
  ],
  [
    "review",
    "display_name = case locale when 'ar' then 'عميل' else 'A customer' end",
    theirs("id", "review"),
  ],
];

/** What goes as a whole, what points at a row before it; `email` is the only value asked for. */
const GONE: [table: string, where: string][] = [
  // Medusa writes each changed address as a new one, and leaves the one before on nothing, where no one
  // can be told by it. Nothing reads those, so they go whoever's they were.
  ["order_address", onNothing("order_address", "order")],
  ["cart_address", onNothing("cart_address", "cart")],
  ["customer_customer_wishlist_wishlist_item", theirs("wishlist_item_id", "wish")],
  ["product_product_wishlist_wishlist_item", theirs("wishlist_item_id", "wish")],
  ["wishlist_item", theirs("id", "wish")],
  ["customer_group_customer", theirs("customer_id", "customer")],
  [
    "account_holder",
    `id in (select account_holder_id from customer_account_holder where ${theirs("customer_id", "customer")})`,
  ],
  ["customer_account_holder", theirs("customer_id", "customer")],
  ["customer_address", theirs("customer_id", "customer")],
  ["customer", theirs("id", "customer")],
  ["auth_mfa_factor", theirs("auth_identity_id", "identity")],
  ["auth_mfa_recovery_code", theirs("auth_identity_id", "identity")],
  ["auth_password_reset_token", theirs("auth_identity_id", "identity")],
  ["auth_verification", theirs("auth_identity_id", "identity")],
  ["provider_identity", theirs("auth_identity_id", "identity")],
  ["auth_identity", theirs("id", "identity")],
  ["team_change", `what = 'consultation' and ${theirs("about", "booking")}`],
  ["consultation", theirs("id", "booking")],
  ["newsletter_signup", "email = (select email from their_email)"],
  ["notification", 'lower("to") = (select email from their_email)'],
  [
    "promotion_campaign_budget_usage",
    `lower(attribute_value) = (select email from their_email) or ${theirs("attribute_value", "customer")}`,
  ],
  // Finished background work, which keeps what it was given: the order, the bag, the address.
  [
    "workflow_execution",
    `state in ('done', 'failed', 'reverted') and exists (select 1 from
       (select id from their_order union select id from their_cart union select id from their_customer
        union select id from their_mobile union select id from their_booking
        union select email from their_email) a
       where strpos(lower(context::text || execution::text), lower(a.id)) > 0)`,
  ],
];

const COUNTED_GOING: [what: string, from: string][] = [
  ["accounts", `customer where ${theirs("id", "customer")} and has_account`],
  ["saved addresses", `customer_address where ${theirs("customer_id", "customer")}`],
  ["wishlist pieces", `wishlist_item where ${theirs("id", "wish")}`],
  ["open bags", `cart where ${theirs("id", "cart")} and completed_at is null`],
  ["consultations", "their_booking"],
  ["newsletter sign-ups", "newsletter_signup where email = (select email from their_email)"],
  ["emails kept after sending", 'notification where lower("to") = (select email from their_email)'],
];
const COUNTED_STAYING: [what: string, from: string][] = [
  ["orders", "their_order"],
  [
    "returns",
    `order_order_return_request_return_request where ${theirs("order_id", "order")} and deleted_at is null`,
  ],
  ["reviews", "their_review"],
];

async function countsOf(trx: Transaction, entries: [string, string][]) {
  const found: PersonPlan["goes"] = [];
  for (const [what, from] of entries) {
    const count = (await trx.raw(`select count(*)::int as n from ${from}`)).rows[0]?.n as number;
    if (count > 0) found.push({ what, count });
  }
  return found;
}

/** What the transaction found of them: null when there is nothing. */
interface Found {
  plan: Omit<PersonPlan, "notYet">;
  team: boolean;
  orderIds: string[];
  bags: (Record<string, unknown> | null)[];
}

async function lookFor(trx: Transaction, email: string): Promise<Found | null> {
  await findTheirs(trx, email);
  const rows = async <T>(sql: string) => (await trx.raw(sql)).rows as T[];
  const ids = async (list: string) =>
    (await rows<{ id: string }>(`select id from their_${list} order by 1`)).map(({ id }) => id);
  const [{ team } = { team: false }] = await rows<{ team: boolean }>(
    `select exists (select 1 from their_email e join
       (select email from staff_member union select email from "user" union select email from invite) t
       on lower(t.email) = e.email) as team`,
  );
  const orderIds = await ids("order");
  const lists = [orderIds, await ids("customer"), await ids("cart"), await ids("identity")];
  const goes = await countsOf(trx, COUNTED_GOING);
  if (!team && goes.length === 0 && lists.every((list) => list.length === 0)) return null;
  const stays = await countsOf(trx, COUNTED_STAYING);
  const byMobile = await rows<{ day: string; name: string }>(
    `select day, name from consultation where id in (select id from their_booking where by_mobile)
     order by day, time, id`,
  );
  const same = await rows<{ number: number }>(
    `select o.display_id as number from "order" o join order_address a on a.id = o.shipping_address_id
     where ${theirs("a.phone", "mobile")} and not ${theirs("o.id", "order")} order by 1`,
  );
  const seen = JSON.stringify([lists, await ids("booking"), goes, stays]);
  return {
    plan: {
      goes,
      stays,
      byMobile,
      sameMobile: same.map(({ number }) => number),
      fingerprint: createHash("sha256").update(seen).digest("hex").slice(0, 16),
    },
    team,
    orderIds,
    bags: (
      await rows<{ metadata: Record<string, unknown> | null }>(
        `select metadata from cart where ${theirs("id", "cart")} and completed_at is null and deleted_at is null`,
      )
    ).map(({ metadata }) => metadata),
  };
}

/** What has to end first: a thing under way needs its customer. */
function notYetOf(orders: OrderRecord[], { team, bags }: Found): NotYet[] {
  const money = (order: OrderRecord) => moneyOf(order, orderTotals(order).total);
  const which = (is: (order: OrderRecord) => boolean) =>
    orders.filter(is).map(({ display_id }) => display_id);
  const found: NotYet[] = [
    { why: "on_its_way", orders: which((order) => orderStatus(order).status === "placed") },
    {
      why: "return",
      orders: which((order) =>
        order.return_requests.some(({ status }) => !["declined", "refunded"].includes(status)),
      ),
    },
    {
      why: "refund",
      orders: which((order) => {
        const now = money(order);
        return now.held > 0 || now.owedBack > 0 || openFailures(order, now).length > 0;
      }),
    },
    {
      why: "to_pay",
      orders: which(
        (order) => orderStatus(order).status !== "placed" && money(order).stillToPay > 0,
      ),
    },
  ];
  const paying = bags.some((metadata) => {
    const hold = holdOf(metadata);
    return hold !== null && stillOpen(hold);
  });
  return [
    ...(team ? [{ why: "team" as const, orders: [] }] : []),
    ...found.filter((one) => one.orders.length > 0),
    ...(paying ? [{ why: "paying" as const, orders: [] }] : []),
  ];
}

/** What erasing them would do; null when the shop knows nobody by this email. Changes nothing. */
export async function readPerson(
  container: MedusaContainer,
  email: string,
): Promise<PersonPlan | null> {
  const found = await databaseOf(container).transaction((trx) => lookFor(trx, email));
  if (found === null) return null;
  const orders = (await readOrders(container, { id: found.orderIds })).toSorted(
    (a, b) => a.display_id - b.display_id,
  );
  return { ...found.plan, notYet: notYetOf(orders, found) };
}

/** Matches the email as a whole, never as the end or the beginning of another. */
const wholeEmail = (email: string) =>
  `(?<![a-z0-9._%+-])${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9-]|\\.[a-z0-9])`;

/** The tables that still hold the email anywhere. */
async function stillIn(trx: Transaction, email: string): Promise<string[]> {
  const { rows } = await trx.raw(
    `select c.table_name::text as name, array_agg(c.column_name::text) as columns
     from information_schema.columns c join information_schema.tables t using (table_schema, table_name)
     where c.table_schema = current_schema() and t.table_type = 'BASE TABLE'
       and c.data_type::text in ('text', 'character varying', 'json', 'jsonb')
     group by 1 order by 1`,
  );
  const tables: string[] = [];
  for (const { name, columns } of rows as { name: string; columns: string[] }[]) {
    const text = columns.map((column) => `"${column}"::text`).join(", ");
    const { rows: held } = await trx.raw(
      `select 1 from "${name}" where lower(concat_ws(' ', ${text})) ~ ? limit 1`,
      [wholeEmail(email)],
    );
    if (held.length > 0) tables.push(name);
  }
  return tables;
}

class StillThere extends Error {
  constructor(readonly tables: string[]) {
    super("The email is still there");
  }
}

/**
 * Erases the person shown with this fingerprint. Answers null when what is there is not what was
 * shown, what has to end first, or the tables that would still hold the email: nothing is changed then.
 */
export async function erasePerson(
  container: MedusaContainer,
  email: string,
  fingerprint: string,
): Promise<{ erased: PersonPlan } | { notYet: NotYet[] } | { stillIn: string[] } | null> {
  const plan = await readPerson(container, email);
  if (plan?.fingerprint !== fingerprint) return null;
  if (plan.notYet.length > 0) return { notYet: plan.notYet };
  try {
    return await databaseOf(container).transaction(async (trx) => {
      const now = await lookFor(trx, email);
      if (now?.plan.fingerprint !== fingerprint) return null;
      for (const [table, set, where] of NAMELESS) {
        await trx.raw(`update "${table}" set ${set} where ${where}`);
      }
      for (const [table, where] of GONE) await trx.raw(`delete from "${table}" where ${where}`);
      const tables = await stillIn(trx, email);
      if (tables.length > 0) throw new StillThere(tables);
      return { erased: plan };
    });
  } catch (error) {
    if (error instanceof StillThere) return { stillIn: error.tables };
    throw error;
  }
}
