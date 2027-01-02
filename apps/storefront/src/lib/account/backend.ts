// The storefront's server asking the backend about an account (feature 003, contracts/store-api.md
// "Accounts", research R10, R11): signing in with an emailed link, the account's orders, bag,
// addresses and wishlist. The token stays on the server; the browser never sees it.
import type { Locale } from "@/i18n/locales";
import { codeOf, send, TRY_AGAIN } from "@/lib/bag/backend";
import type { AddressParts } from "@/lib/checkout/details";
import type { ReviewBody } from "@/lib/checkout/backend";
import { type OrderView, orderViewSchema } from "@/lib/checkout/schema";
import { readable } from "@/lib/typed";
import {
  addressesSchema,
  type OrderSummary,
  orderSummarySchema,
  type SavedAddress,
  type SavedPiece,
  savedPieceSchema,
} from "./schema";

/** Why not: the backend's code, or "try_again" when it could not answer. */
export type Refused = { refused: string; status: number };

/** What reading an account's part gives: it, "signed_out" for a token that no longer works. */
export type Read<T> = T | "signed_out" | null;

/** The account's token, as the backend reads it. */
export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
const tokenSchema = { parse: (answer: unknown) => (answer as { token?: unknown } | null)?.token };

/** A refusal from the reply, or null when the backend answered yes. */
function refusalOf(reply: Awaited<ReturnType<typeof send>>): Refused | null {
  if (reply === null || reply.status >= 500) return TRY_AGAIN;
  if (reply.status >= 400) return { refused: codeOf(reply), status: reply.status };
  return null;
}

/**
 * Asks for a sign-in link (FR-033): the same answer for any email. `client` is the shopper's
 * address, for the limit per address.
 */
export async function askSignInLink(
  body: { email: string; locale: Locale; next?: string; save?: string },
  client: string | null,
): Promise<"sent" | Refused> {
  const reply = await send(
    "/store/sign-in-links",
    "POST",
    body.locale,
    body,
    client === null ? {} : { "x-forwarded-for": client },
  );
  return refusalOf(reply) ?? "sent";
}

/** Signs in with the link's key: Medusa's token, or why not ("link" for a wrong or used one). */
export async function signInWithLink(
  email: string,
  key: string,
): Promise<{ token: string } | Refused> {
  const reply = await send("/auth/customer/email-link", "POST", "en", { email, key });
  if (reply?.status === 401) return { refused: "link", status: 401 };
  const refused = refusalOf(reply);
  if (refused !== null) return refused;
  const token = tokenSchema.parse(reply?.answer);
  return typeof token === "string" ? { token } : TRY_AGAIN;
}

/**
 * The first sign-in makes the account (Medusa's `POST /store/customers`, `has_account` true) for
 * the email that signed in, then a new token carries it.
 */
export async function makeAccount(token: string, email: string): Promise<string | null> {
  const made = await send("/store/customers", "POST", "en", { email }, bearer(token));
  if (refusalOf(made) !== null) return null;
  return refreshToken(token);
}

/** Medusa's token refreshed: the same customer, 30 days from now. */
export async function refreshToken(token: string): Promise<string | null> {
  const reply = await send("/auth/token/refresh", "POST", "en", {}, bearer(token));
  const fresh = refusalOf(reply) === null ? tokenSchema.parse(reply?.answer) : undefined;
  return typeof fresh === "string" ? fresh : null;
}

/** Reads `path` with the token and parses its answer. */
async function read<T>(
  token: string,
  path: string,
  locale: Locale,
  parse: (answer: unknown) => T | undefined,
): Promise<Read<T>> {
  const reply = await send(path, "GET", locale, undefined, bearer(token));
  // 404: the token is good, but its customer is gone (the trial was cleared, or they asked for it).
  if (reply?.status === 401 || reply?.status === 404) return "signed_out";
  if (refusalOf(reply) !== null) return null;
  const parsed = parse(reply?.answer);
  if (parsed === undefined) {
    console.error(`The backend's answer to ${path} is not as expected`);
    return null;
  }
  return parsed;
}

/** The signed-in customer's email. */
export function readEmail(token: string): Promise<Read<string>> {
  return read(token, "/store/customers/me", "en", (answer) => {
    const email = (answer as { customer?: { email?: unknown } } | null)?.customer?.email;
    return typeof email === "string" ? email : undefined;
  });
}

/** The account's orders and its email's guest orders, newest first (FR-034). */
export function readOrders(token: string, locale: Locale): Promise<Read<OrderSummary[]>> {
  return read(
    token,
    "/store/customers/me/orders-all",
    locale,
    (answer) => orderSummarySchema.array().safeParse(answer).data,
  );
}

/** One of the account's orders; "not_found" for another's. */
export async function readAccountOrder(
  token: string,
  id: string,
  locale: Locale,
): Promise<Read<OrderView> | "not_found"> {
  const path = `/store/customers/me/orders/${encodeURIComponent(id)}`;
  const reply = await send(path, "GET", locale, undefined, bearer(token));
  if (reply?.status === 404) return "not_found";
  if (reply?.status === 401) return "signed_out";
  if (refusalOf(reply) !== null) return null;
  return orderViewSchema.safeParse(reply?.answer).data ?? null;
}

/** "Ask to cancel" on the account's order page (FR-024): the order, or why not. */
export async function askToCancelAccountOrder(
  token: string,
  id: string,
  reason: string | undefined,
  locale: Locale,
): Promise<{ order: OrderView } | Refused> {
  const path = `/store/customers/me/orders/${encodeURIComponent(id)}/cancel-request`;
  const reply = await send(
    path,
    "POST",
    locale,
    reason === undefined ? {} : { reason },
    bearer(token),
  );
  const refused = refusalOf(reply);
  if (refused !== null) return refused;
  const order = orderViewSchema.safeParse(reply?.answer).data;
  return order === undefined ? TRY_AGAIN : { order };
}

/** The returns of one of the account's orders at the backend (feature 005). */
export const accountReturnsPath = (id: string) =>
  `/store/customers/me/orders/${encodeURIComponent(id)}/returns`;

/** Writes a review of a piece of one of the account's delivered orders (FR-041). */
export async function writeAccountOrderReview(
  token: string,
  id: string,
  review: ReviewBody,
  locale: Locale,
): Promise<{ order: OrderView } | Refused> {
  const path = `/store/customers/me/orders/${encodeURIComponent(id)}/reviews`;
  const reply = await send(
    path,
    "POST",
    locale,
    {
      product_id: review.productId,
      display_name: review.displayName,
      body: review.body,
      locale,
    },
    bearer(token),
  );
  const refused = refusalOf(reply);
  if (refused !== null) return refused;
  const order = orderViewSchema.safeParse(reply?.answer).data;
  return order === undefined ? TRY_AGAIN : { order };
}

const cartIdOf = (answer: unknown) => {
  const id = (answer as { cartId?: unknown } | null)?.cartId;
  return typeof id === "string" ? id : null;
};

/** The account's open bag, or null (research R11). */
export async function accountBag(token: string): Promise<string | null> {
  const reply = await send("/store/customers/me/bag", "GET", "en", undefined, bearer(token));
  return refusalOf(reply) === null ? cartIdOf(reply?.answer) : null;
}

/** The device's bag joins the account's; the account's bag, or null when it could not. */
export async function joinBag(token: string, cartId: string): Promise<string | null> {
  const reply = await send(
    "/store/customers/me/bag/join",
    "POST",
    "en",
    { cart_id: cartId },
    bearer(token),
  );
  return refusalOf(reply) === null ? cartIdOf(reply?.answer) : null;
}

/** The account's saved addresses, the default first. */
export function readAddresses(token: string): Promise<Read<SavedAddress[]>> {
  return read(
    token,
    "/store/customers/me/addresses",
    "en",
    (answer) => addressesSchema.safeParse(answer).data,
  );
}

/** An address as the pages send it; the mobile in E.164. */
export type AddressInput = AddressParts;

const medusaAddress = (address: AddressInput, isDefault: boolean) => {
  const t = (text: string) => readable(text).trim();
  return {
    first_name: t(address.name),
    last_name: "",
    phone: address.mobile,
    country_code: "eg",
    province: address.governorate,
    city: t(address.city),
    address_1: t(address.street),
    metadata: {
      building: t(address.building),
      floor: t(address.floor),
      apartment: t(address.apartment),
      landmark: t(address.landmark),
    },
    is_default_shipping: isDefault,
  };
};

/** The backend's answer to a change of the addresses: done, or why not with the fields. */
export type AddressResult = "saved" | (Refused & { fields?: string[] });

function addressResult(reply: Awaited<ReturnType<typeof send>>): AddressResult {
  const refused = refusalOf(reply);
  if (refused === null) return "saved";
  const fields = (reply?.answer as { fields?: unknown } | null)?.fields;
  return Array.isArray(fields) ? { ...refused, fields: fields.map(String) } : refused;
}

/** Saves a new address, the default if asked. */
export async function addAddress(
  token: string,
  address: AddressInput,
  isDefault: boolean,
): Promise<AddressResult> {
  return addressResult(
    await send(
      "/store/customers/me/addresses",
      "POST",
      "en",
      medusaAddress(address, isDefault),
      bearer(token),
    ),
  );
}

/** Changes a saved address. */
export async function editAddress(
  token: string,
  id: string,
  address: AddressInput,
  isDefault: boolean,
): Promise<AddressResult> {
  return addressResult(
    await send(
      `/store/customers/me/addresses/${encodeURIComponent(id)}`,
      "POST",
      "en",
      medusaAddress(address, isDefault),
      bearer(token),
    ),
  );
}

/** Deletes a saved address. */
export async function deleteAddress(token: string, id: string): Promise<AddressResult> {
  return addressResult(
    await send(
      `/store/customers/me/addresses/${encodeURIComponent(id)}`,
      "DELETE",
      "en",
      undefined,
      bearer(token),
    ),
  );
}

const wishlistOf = (answer: unknown) => savedPieceSchema.array().safeParse(answer).data;

/** The account's wishlist, newest first, at today's prices (FR-036). */
export function readWishlist(token: string, locale: Locale): Promise<Read<SavedPiece[]>> {
  return read(token, "/store/customers/me/wishlist", locale, wishlistOf);
}

/** Saves or removes a piece; the wishlist after, or why not. */
export async function changeWishlist(
  token: string,
  productId: string,
  save: boolean,
  locale: Locale,
): Promise<{ wishlist: SavedPiece[] } | Refused> {
  const path = `/store/customers/me/wishlist${save ? "" : `/${encodeURIComponent(productId)}`}`;
  const body = save ? { product_id: productId } : undefined;
  const reply = await send(path, save ? "POST" : "DELETE", locale, body, bearer(token));
  const refused = refusalOf(reply);
  if (refused !== null) return refused;
  const wishlist = wishlistOf(reply?.answer);
  return wishlist === undefined ? TRY_AGAIN : { wishlist };
}
