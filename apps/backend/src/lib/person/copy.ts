// A person's copy of what the shop keeps about them (feature 006, FR-034, contracts/commands.md
// "person.sh"): one object in plain names, which deploy/person.sh saves as a file to send to them.
import type { MedusaContainer } from "@medusajs/framework/types";
import { egyptDay } from "../egypt-days";
import { databaseOf, type Transaction } from "../launch/clear-trial";
import { paymentsOf } from "../order-payments";
import { returnsOf } from "../order-returns";
import { type OrderRecord, orderView, readOrders } from "../order-view";
import { findTheirs, isEmail, theirs } from "./theirs";

type Row = Record<string, unknown>;

/** A saved address as it was typed. */
const ADDRESS = (table: string) => `jsonb_strip_nulls(jsonb_build_object(
  'name', trim(concat_ws(' ', ${table}.first_name, ${table}.last_name)), 'mobile', ${table}.phone,
  'governorate', ${table}.province, 'city', ${table}.city, 'street', ${table}.address_1,
  'more', ${table}.metadata))`;

/** The parts of the copy that are rows of the database, each with its question. */
const PARTS = {
  accounts: `select trim(concat_ws(' ', c.first_name, c.last_name)) as name, c.email, c.phone as mobile,
      c.has_account as "signsIn", c.created_at as since,
      (select coalesce(jsonb_agg(${ADDRESS("a")}), '[]') from customer_address a where a.customer_id = c.id) as addresses
    from customer c where ${theirs("c.id", "customer")} order by c.created_at, c.id`,
  wishlist: `select p.title as piece, w.created_at as saved from wishlist_item w
      join product_product_wishlist_wishlist_item l on l.wishlist_item_id = w.id
      join product p on p.id = l.product_id
    where ${theirs("w.id", "wish")} order by w.created_at, w.id`,
  openBags: `select b.created_at as started, b.updated_at as changed, b.email, ${ADDRESS("a")} as address,
      (select coalesce(jsonb_agg(jsonb_build_object('piece', i.product_title, 'choice', i.variant_title,
         'quantity', i.quantity)), '[]') from cart_line_item i where i.cart_id = b.id and i.deleted_at is null) as pieces
    from cart b left join cart_address a on a.id = b.shipping_address_id
    where ${theirs("b.id", "cart")} and b.completed_at is null order by b.created_at, b.id`,
  consultations: `select day, time, place, plan, status, name, mobile, email, note,
      "where", team_note as "shopNote", locale as language, created_at as asked,
      id in (select id from their_booking where by_mobile) as "foundByMobileOnly"
    from consultation where ${theirs("id", "booking")} order by day, time, id`,
  newsletter: `select email, locale as language, created_at as "signedUp", unsubscribed_at as unsubscribed
    from newsletter_signup where email = (select email from their_email)`,
  reviews: `select p.title as piece, r.display_name as name, r.body as words, r.locale as language,
      r.status, r.created_at as written
    from review r left join product_product_review_review l on l.review_id = r.id
      left join product p on p.id = l.product_id
    where ${theirs("r.id", "review")} order by r.created_at, r.id`,
  emailsSent: `select template as email, created_at as sent from notification
    where lower("to") = (select email from their_email) order by created_at, id`,
  // The back office keeps an email or address it changed on an order, as it was before. An email that
  // is not theirs is the one of whoever had the order before them.
  changedOnOrders: `select o.display_id as order, a.details->>'type' as what, a.details->'old' as before,
      a.created_at as changed
    from order_change_action a join order_change c on c.id = a.order_change_id
      join "order" o on o.id = a.order_id
    where ${theirs("a.order_id", "order")} and c.change_type = 'update_order'
      and (a.details->>'type' in ('shipping_address', 'billing_address')
        or (a.details->>'type' = 'email' and lower(a.details->>'old') = (select email from their_email)))
    order by a.created_at, a.id`,
  // Orders made in someone else's account with this email: only that it is on them.
  emailOnOrdersOfOthers: `select o.display_id as order, o.created_at as placed from "order" o
    where ${theirs("o.id", "email_on")} order by 1`,
  team: `select role, status, created_at as since from staff_member
    where lower(email) = (select email from their_email)`,
} as const;

/** An order with all that is under it, as its customer's page has it, and the words kept with it. */
async function orderCopy(container: MedusaContainer, order: OrderRecord) {
  const view = await orderView(container, order, undefined);
  const plan = order.order_progress;
  const titles = new Map(view.lines.map(({ id, title }) => [id, title]));
  return {
    number: view.number,
    placed: view.placedAt,
    language: view.locale,
    status: view.status,
    since: view.statusAt,
    name: view.contact.name,
    mobile: view.contact.mobile,
    email: view.contact.email,
    address: view.address,
    pieces: view.lines.map(({ title, options, customSize, quantity, unitPrice, lineTotal }) => ({
      piece: title,
      choices: Object.fromEntries(options.map(({ name, value }) => [name, value])),
      ...(customSize === null ? {} : { customSize }),
      quantity,
      price: unitPrice,
      total: lineTotal,
    })),
    code: view.coupon,
    deliveryFee: view.deliveryWaived ? 0 : view.deliveryFee,
    total: view.total,
    vat: view.vat,
    paid: view.payment.paid,
    payments: paymentsOf(order).map(({ way, online, amount, paidOn, note, removed }) => ({
      way: online?.method ?? way,
      card: online?.cardLast4 ?? null,
      amount,
      paid: paidOn,
      note,
      removed: removed !== null,
    })),
    refunds: view.payment.refunds,
    delivery:
      plan == null
        ? null
        : {
            day: plan.delivery_day,
            note: plan.delivery_note,
            courier: plan.courier_name,
            courierLink: plan.courier_link,
          },
    cancelRequests: order.cancel_requests.map(({ created_at, reason, status }) => ({
      asked: created_at,
      reason,
      status,
    })),
    paymentsAskedFor: order.payment_requests.map(({ created_at, amount }) => ({
      asked: created_at,
      amount,
    })),
    returns: returnsOf(order).map(({ created_at, status, items, explanation, answer, amount }) => ({
      asked: created_at,
      status,
      pieces: items.map(({ lineId, quantity, reason }) => ({
        piece: titles.get(lineId),
        quantity,
        reason,
      })),
      explanation,
      answer,
      amount,
    })),
  };
}

/** Everything the shop keeps about the person with this email; null when it knows nobody by it. */
export async function copyPerson(container: MedusaContainer, email: string): Promise<Row | null> {
  if (!isEmail(email)) return null;
  const { parts, orderIds } = await databaseOf(container).transaction(async (trx: Transaction) => {
    await findTheirs(trx, email);
    const parts: Record<string, Row[]> = {};
    for (const [name, sql] of Object.entries(PARTS)) parts[name] = (await trx.raw(sql)).rows;
    const { rows } = await trx.raw("select id from their_order");
    return { parts, orderIds: rows.map(({ id }) => id as string) };
  });
  if (orderIds.length === 0 && Object.values(parts).every((rows) => rows.length === 0)) return null;
  const orders = (await readOrders(container, { id: orderIds })).toSorted(
    (a, b) => a.display_id - b.display_id,
  );
  return {
    email,
    copied: egyptDay(new Date()),
    ...parts,
    orders: await Promise.all(orders.map((order) => orderCopy(container, order))),
  };
}
