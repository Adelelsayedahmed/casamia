// Erasing a person (feature 006, FR-035, contracts/commands.md "person.sh", data-model.md "Erasing a
// person"): what need not be kept goes, and what must be kept, their orders and payments, loses the
// name, the contact details and the address. In one database transaction, which ends by looking for
// their email in every table: found anywhere, nothing is erased.
import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { PAYMOB } from "../../workflows/seed/ensure-region";
import { BAG_WAIT } from "../bag-wait";
import { egyptDay } from "../egypt-days";
import { databaseOf, type Transaction } from "../launch/clear-trial";
import { openFailures } from "../order-refunds";
import { moneyOf } from "../order-payments";
import { type OrderRecord, orderStatus, orderTotals, readOrders } from "../order-view";
import { LATE_MS } from "../payment-hold";
import { findTheirs, isEmail, mentions, theirs } from "./theirs";

/** Why they can't be erased yet, and which orders, by number, or consultations, by day, it is about. */
export interface NotYet {
  why: "team" | "on_its_way" | "return" | "refund" | "to_pay" | "paying" | "visit";
  which: (number | string)[];
}

export interface PersonPlan {
  notYet: NotYet[];
  /** What goes: how many of each. Those with none are left out. */
  goes: { what: string; count: number }[];
  /** What stays without their name, in the same way. */
  stays: { what: string; count: number }[];
  /** The numbers of their orders, which stay. */
  orders: number[];
  /** Bookings with no email, found by the mobile on the person's own things: theirs, or a relative's. */
  byMobile: { day: string; name: string }[];
  /** Orders in someone else's account with this person's email, which gives way to the account's own. */
  emailOn: number[];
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

/** Two questions, not one: each finds its answers at once, where one would read every order each time. */
const onNothing = (table: string, owner: string) =>
  ["shipping_address_id", "billing_address_id"]
    .map((on) => `not exists (select 1 from "${owner}" o where o.${on} = "${table}".id)`)
    .join(" and ");
const accountsEmail = (table: string) =>
  `email = (select c.email from customer c where c.id = "${table}".customer_id)`;

/** What stays without the person: the table, what changes, which rows. */
const NAMELESS: [table: string, set: string, where: string][] = [
  [
    "order",
    `email = null, customer_id = null, metadata = (select jsonb_object_agg(key, value)
       from jsonb_each(metadata) where key in ${ORDER_KEEPS})`,
    theirs("id", "order"),
  ],
  // Medusa writes each changed address as a new one, and leaves the one before on nothing, where no one
  // can be told by it. Nothing reads those, so they are emptied whoever's they were.
  ...(["order", "cart"] as const).map((owner): [string, string, string] => [
    `${owner}_address`,
    `${NO_ADDRESS}, customer_id = null`,
    `${theirs("id", `${owner}_address`)} or
     (first_name is distinct from '${ERASED}' and ${onNothing(`${owner}_address`, owner)})`,
  ]),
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
  // Someone else's account had this person's email typed on it: the account has its own.
  ["order", accountsEmail("order"), theirs("id", "email_on")],
  ["cart", accountsEmail("cart"), "lower(email) = (select email from their_email)"],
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
  // An address or email changed in the back office is kept there, before and after, and so is the email
  // of an order given to another account. What counts pieces stays.
  [
    "order_change_action",
    `internal_note = null, details = case when details is null or details->'reference_id' is not null
       then details else jsonb_strip_nulls(jsonb_build_object('type', details->'type')) end`,
    theirs("order_id", "order"),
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

/**
 * Where customers and the team write in their own words, and where an order of someone else keeps an
 * email it had for a while: this person's email is taken out of them, and the rest stays.
 */
const WRITTEN_IN = [
  "cancel_request",
  "cart_address",
  "consultation",
  "customer_address",
  "fulfillment_address",
  "order_address",
  "order_change",
  "order_change_action",
  "order_progress",
  "payment_collection",
  "refund",
  "return_request",
  "review",
];

/** What goes as a whole, what points at a row before it. */
const GONE: [table: string, where: string][] = [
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
  // And those to the team about their consultation, which one that failed would be made from again.
  [
    "notification",
    `lower("to") = (select email from their_email) or ${theirs("data->>'consultation_id'", "booking")}`,
  ],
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
  ["consultations", "their_booking where not by_mobile"],
  ["newsletter sign-ups", "newsletter_signup where email = (select email from their_email)"],
  ["emails kept after sending", 'notification where lower("to") = (select email from their_email)'],
  [
    "notes with their email in them, which is taken out",
    `(${WRITTEN_IN.map(
      (table) =>
        `select 1 from ${table} t where ${mentions("t")} and not ${theirs("t.id", "booking")}`,
    ).join(" union all ")}) n`,
  ],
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
  plan: Omit<PersonPlan, "notYet" | "orders">;
  team: boolean;
  orderIds: string[];
  openBags: string[];
  /** Money may still come in on Paymob's page for a bag or an order of theirs. */
  paying: boolean;
  /** Confirmed consultations still to come. */
  visits: { day: string; by_mobile: boolean }[];
}

// Until the shop has heard the last of an attempt to pay (jobs/paymob-inquiry.ts): then the bag's
// pieces are given back, and money that came late has found its order.
const PAYING = `select exists (select 1 from cart where ${theirs("id", "cart")}
    and completed_at is null and coalesce(metadata->>'payment_hold', '') <> '')
  or exists (select 1 from payment_session where ${theirs("payment_collection_id", "payment_collection")}
    and provider_id = '${PAYMOB}' and deleted_at is null and (status = 'pending' or (status = 'canceled'
      and (data->>'expires_at')::timestamptz > now() - interval '${String(LATE_MS)} milliseconds')))
  as paying`;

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
  const numbers = async (sql: string) =>
    (
      await rows<{ number: number }>(
        `select o.display_id as number from "order" o ${sql} order by 1`,
      )
    ).map(({ number }) => number);
  const sameMobile = await numbers(`join order_address a on a.id = o.shipping_address_id
    where ${theirs("a.phone", "mobile")} and not ${theirs("o.id", "order")}`);
  const emailOn = await numbers(`where ${theirs("o.id", "email_on")}`);
  const [{ paying } = { paying: false }] = await rows<{ paying: boolean }>(PAYING);
  const visits = await rows<{ day: string; by_mobile: boolean }>(
    `select b.day, t.by_mobile from consultation b join their_booking t on t.id = b.id
     where b.status = 'confirmed' and b.day >= '${egyptDay(new Date())}' order by 1`,
  );
  const openBags = await rows<{ id: string }>(
    `select id from cart where ${theirs("id", "cart")} and completed_at is null and deleted_at is null`,
  );
  const seen = JSON.stringify([lists, await ids("booking"), goes, stays, emailOn]);
  return {
    plan: {
      goes,
      stays,
      byMobile,
      emailOn,
      sameMobile,
      fingerprint: createHash("sha256").update(seen).digest("hex").slice(0, 16),
    },
    team,
    orderIds,
    openBags: openBags.map(({ id }) => id),
    paying,
    visits,
  };
}

/** What only the transaction that erases can be sure of: money on its way, or a visit to come. */
function underWay({ paying, visits }: Found, byMobileToo: boolean): NotYet[] {
  const days = visits.filter(({ by_mobile }) => byMobileToo || !by_mobile).map(({ day }) => day);
  return [
    ...(paying ? [{ why: "paying" as const, which: [] }] : []),
    ...(days.length > 0 ? [{ why: "visit" as const, which: days }] : []),
  ];
}

/** What has to end first: a thing under way needs its customer. */
function notYetOf(orders: OrderRecord[], { team }: Found): NotYet[] {
  const money = (order: OrderRecord) => moneyOf(order, orderTotals(order).total);
  const which = (is: (order: OrderRecord) => boolean) =>
    orders.filter(is).map(({ display_id }) => display_id);
  const found: NotYet[] = [
    { why: "on_its_way", which: which((order) => orderStatus(order).status === "placed") },
    {
      why: "return",
      which: which((order) =>
        order.return_requests.some(({ status }) => !["declined", "refunded"].includes(status)),
      ),
    },
    {
      why: "refund",
      which: which((order) => {
        const now = money(order);
        return now.held > 0 || now.owedBack > 0 || openFailures(order, now).length > 0;
      }),
    },
    {
      why: "to_pay",
      which: which(
        (order) => orderStatus(order).status !== "placed" && money(order).stillToPay > 0,
      ),
    },
  ];
  return [
    ...(team ? [{ why: "team" as const, which: [] }] : []),
    ...found.filter((one) => one.which.length > 0),
  ];
}

/** What there is of them now, with the reasons to wait; null when the shop knows nobody by this email. */
async function readNow(container: MedusaContainer, email: string) {
  if (!isEmail(email)) return null;
  const found = await databaseOf(container).transaction((trx) => lookFor(trx, email));
  if (found === null) return null;
  const orders = (await readOrders(container, { id: found.orderIds })).toSorted(
    (a, b) => a.display_id - b.display_id,
  );
  const plan: PersonPlan = {
    ...found.plan,
    orders: orders.map(({ display_id }) => display_id),
    notYet: [...notYetOf(orders, found), ...underWay(found, false)],
  };
  return { plan, openBags: found.openBags };
}

/** What erasing them would do; null when the shop knows nobody by this email. Changes nothing. */
export const readPerson = async (
  container: MedusaContainer,
  email: string,
): Promise<PersonPlan | null> => (await readNow(container, email))?.plan ?? null;

/** Takes the email out of what people wrote, then answers the tables that still hold it anywhere. */
async function stillIn(trx: Transaction): Promise<string[]> {
  const { rows } = await trx.raw(
    `select c.table_name::text as table, c.column_name::text as column, c.data_type::text as type
     from information_schema.columns c join information_schema.tables t using (table_schema, table_name)
     where c.table_schema = current_schema() and t.table_type = 'BASE TABLE'
       and c.data_type::text in ('text', 'character varying', 'json', 'jsonb')
     order by 1, 2`,
  );
  const tables = new Set<string>();
  for (const { table, column, type } of rows as { table: string; column: string; type: string }[]) {
    if (WRITTEN_IN.includes(table)) {
      await trx.raw(
        `update "${table}" set "${column}" = regexp_replace("${column}"::text,
           (select whole from their_email), '[erased]', 'gi')::${type} where ${mentions(`"${column}"`)}`,
      );
      continue;
    }
    const { rows: held } = await trx.raw(
      `select 1 from "${table}" where ${mentions(`"${column}"`)} limit 1`,
    );
    if (held.length > 0) tables.add(table);
  }
  return [...tables];
}

class StillThere extends Error {
  constructor(readonly tables: string[]) {
    super("The email is still there");
  }
}

async function eraseIn(trx: Transaction): Promise<void> {
  for (const [table, set, where] of NAMELESS) {
    await trx.raw(`update "${table}" set ${set} where ${where}`);
  }
  for (const [table, where] of GONE) await trx.raw(`delete from "${table}" where ${where}`);
  const tables = await stillIn(trx);
  if (tables.length > 0) throw new StillThere(tables);
}

/**
 * Erases the person shown with this fingerprint, and the consultations found by their mobile alone only
 * when asked to. Answers null when what is there is not what was shown, what has to end first, or the
 * tables that would still hold the email: nothing is changed then.
 */
export async function erasePerson(
  container: MedusaContainer,
  email: string,
  fingerprint: string,
  byMobileToo = false,
): Promise<{ erased: PersonPlan } | { notYet: NotYet[] } | { stillIn: string[] } | null> {
  const shown = await readNow(container, email);
  if (shown?.plan.fingerprint !== fingerprint) return null;
  const { plan, openBags } = shown;
  if (plan.notYet.length > 0) return { notYet: plan.notYet };
  const erase = () =>
    databaseOf(container).transaction(async (trx) => {
      const now = await lookFor(trx, email);
      if (now?.plan.fingerprint !== fingerprint) return null;
      const notYet = underWay(now, byMobileToo);
      if (notYet.length > 0) return { notYet };
      if (!byMobileToo) await trx.raw("delete from their_booking where by_mobile");
      await eraseIn(trx);
      return { erased: plan };
    });
  try {
    // Under the locks of their open bags, which paying takes too: none starts meanwhile.
    return await container.resolve(Modules.LOCKING).execute(openBags, erase, { timeout: BAG_WAIT });
  } catch (error) {
    if (error instanceof StillThere) return { stillIn: error.tables };
    throw error;
  }
}
