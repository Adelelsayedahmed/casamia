// What the shop keeps about a person (feature 006, FR-034, FR-035, data-model.md "Erasing a
// person"), found by their email: their accounts and the orders, bags and bookings made with it, and
// the mobiles on those. Deleted ones too, as their rows are still there.
import type { Transaction } from "../launch/clear-trial";

/** The rows of one of the person's lists, which `findTheirs` keeps for the transaction. */
export const theirs = (column: string, list: string) =>
  `${column} in (select id from their_${list})`;

/** Nothing, or only a part of an email, would be found in everyone's notes. */
export const isEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

/**
 * Matches the email as a whole, never as the end or the beginning of another. In JSON a line break is
 * written as a letter after a backslash, which is no part of an address.
 */
const wholeEmail = (email: string) =>
  `(?:(?<![a-z0-9._%+-])|(?<=\\\\[bfnrt]))${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9-]|\\.[a-z0-9])`;

/** Whether the text of a column, or of a whole row, holds their email. */
export const mentions = (what: string) =>
  `(case when strpos(lower(${what}::text), (select email from their_email)) > 0
    then lower(${what}::text) ~ (select whole from their_email) else false end)`;

/** An order or a bag made in the account of someone else, whatever email was typed on it. */
const ofAnother = (table: string) => `exists (select 1 from customer c
  where c.id = "${table}".customer_id and c.has_account and not ${theirs("c.id", "customer")})`;

/** Finds them; `email` is in lower case. */
export async function findTheirs(trx: Transaction, email: string): Promise<void> {
  const list = (name: string, sql: string, values: readonly unknown[] = []) =>
    trx.raw(`create temporary table their_${name} on commit drop as ${sql}`, values);
  await list("email", "select ?::text as email, ?::text as whole", [email, wholeEmail(email)]);
  await list("customer", "select id from customer where lower(email) = ?", [email]);
  // What an account was used for is its owner's, also when they typed this person's email. A guest's
  // customer is only the email first typed: once the team corrected the order's email, the order is
  // someone else's.
  await list(
    "account",
    `select id from customer where has_account and ${theirs("id", "customer")}`,
  );
  await list(
    "order",
    `select id from "order" where (lower(email) = ? and not ${ofAnother("order")})
     or ${theirs("customer_id", "account")}`,
    [email],
  );
  await list(
    "email_on",
    `select id from "order" where lower(email) = ? and not ${theirs("id", "order")}`,
    [email],
  );
  await list(
    "cart",
    `select id from cart where (lower(email) = ? and not ${ofAnother("cart")})
     or ${theirs("customer_id", "account")} or id in (select cart_id from order_cart where ${theirs("order_id", "order")})`,
    [email],
  );
  await list(
    "order_address",
    `select id from order_address where ${theirs("customer_id", "account")} or id in
       (select unnest(array[shipping_address_id, billing_address_id]) from "order" where ${theirs("id", "order")})`,
  );
  await list(
    "cart_address",
    `select id from cart_address where ${theirs("customer_id", "account")} or id in
       (select unnest(array[shipping_address_id, billing_address_id]) from cart where ${theirs("id", "cart")})`,
  );
  await list(
    "fulfillment",
    `select fulfillment_id as id from order_fulfillment where ${theirs("order_id", "order")}`,
  );
  await list(
    "payment_collection",
    `select payment_collection_id as id from order_payment_collection where ${theirs("order_id", "order")}
     union select payment_collection_id from cart_payment_collection where ${theirs("cart_id", "cart")}`,
  );
  await list(
    "review",
    `select review_id as id from order_order_review_review where ${theirs("order_id", "order")}`,
  );
  await list(
    "wish",
    `select wishlist_item_id as id from customer_customer_wishlist_wishlist_item
     where ${theirs("customer_id", "customer")}`,
  );
  await list(
    "identity",
    `select auth_identity_id as id from provider_identity where lower(entity_id) = ?
     union select id from auth_identity where app_metadata->>'customer_id' in (select id from their_customer)`,
    [email],
  );
  await list(
    "mobile",
    `select phone as id from customer where ${theirs("id", "customer")} and phone <> ''
     union select phone from customer_address where ${theirs("customer_id", "customer")} and phone <> ''
     union select phone from order_address where ${theirs("id", "order_address")} and phone <> ''
     union select phone from cart_address where ${theirs("id", "cart_address")} and phone <> ''
     union select mobile from consultation where lower(email) = ?`,
    [email],
  );
  // A booking without an email can only be told by its mobile: the owner sees these apart.
  await list(
    "booking",
    `select id, email is null as by_mobile from consultation
     where lower(email) = ? or (email is null and ${theirs("mobile", "mobile")})`,
    [email],
  );
}
