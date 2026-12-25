// The storefront's server asking the backend about a bag (feature 003, research R2,
// contracts/store-api.md): the shop's key, 2.5 s at most per call, answers checked. The browser
// never sees the cart id or the backend's address. Plain fetch, not Medusa's SDK: the SDK keeps a
// refusal's message and drops its `code`.
import { z } from "zod";
import type { Locale } from "@/i18n/locales";
import { medusaLocales } from "@/lib/catalog/navigation";
import { timed } from "@/lib/catalog/pages";
import { readEnv } from "@/lib/env";
import { type BagView, parseBag } from "./schema";

/** The bag, or why not: the backend's code, or "try_again" when it could not answer. */
export type BagResult =
  | { bag: BagView }
  | {
      refused: string;
      status: number;
      /** A code's minimum, when that is why it was refused. */
      minOrder?: number;
    };

/** What `bag-lines` takes (contracts/store-api.md). */
export interface NewLine {
  variant_id: string;
  quantity?: number;
  custom_size?: { length_cm: number; width_cm: number; height_cm?: number };
}

export interface Reply {
  status: number;
  answer: unknown;
}

export const TRY_AGAIN = { refused: "try_again", status: 503 } as const;

const refusalSchema = z.object({ code: z.string() });
const minimumSchema = z.object({ min_order: z.number().int() });
const cartSchema = z.object({ cart: z.object({ id: z.string() }) });

/**
 * How long a call that places an order or has the backend ask Paymob may take: Paymob itself is
 * given 10 s. Given up sooner, the shopper is told to try again while it goes through.
 */
export const PAYMENT_WAIT_MS = 15_000;

/** A path as the log may hold it: a private link's key is left out. */
const withoutKey = (path: string) =>
  path.replace(/^(\/store\/(?:order-pages|payment-requests)\/[^/]+)\/[^/]+/, "$1/…");

/**
 * One call to the backend; null when it is down or slower than 2.5 s, or `ms`. `headers` adds to the
 * shop's key and the language.
 */
export async function send(
  path: string,
  method: "GET" | "POST" | "DELETE",
  locale: Locale,
  body?: unknown,
  headers: Record<string, string> = {},
  ms?: number,
): Promise<Reply | null> {
  const env = readEnv(process.env);
  try {
    return await timed(async (signal) => {
      const response = await fetch(`${env.medusaBackendUrl}${path}`, {
        method,
        headers: {
          "content-type": "application/json",
          "x-publishable-api-key": env.medusaPublishableKey,
          "x-medusa-locale": medusaLocales[locale],
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal,
      });
      const answer: unknown = await response.json().catch(() => null);
      return { status: response.status, answer };
    }, ms);
  } catch (error) {
    console.error(`The backend could not be asked (${method} ${withoutKey(path)}):`, error);
    return null;
  }
}

/**
 * A refusal's code: the bag routes' own, or for Medusa's routes, which answer `{ type, message }`,
 * "not_found" or "not_allowed".
 */
export const codeOf = ({ status, answer }: Reply) =>
  refusalSchema.safeParse(answer).data?.code ?? (status === 404 ? "not_found" : "not_allowed");

/** A bag's address at the backend: the id comes from a cookie, which the shopper can change. */
export const cartPath = (id: string) => `/store/carts/${encodeURIComponent(id)}`;

export function bagOf(reply: Reply | null): BagResult {
  if (reply === null || reply.status >= 500) return TRY_AGAIN;
  if (reply.status >= 400) {
    const minOrder = minimumSchema.safeParse(reply.answer).data?.min_order;
    return {
      refused: codeOf(reply),
      status: reply.status,
      ...(minOrder === undefined ? {} : { minOrder }),
    };
  }
  const bag = parseBag(reply.answer);
  return bag === null ? TRY_AGAIN : { bag };
}

/**
 * A new, empty bag in the store's region (the key's channel); null when it cannot be made. Made
 * with a signed-in customer's token, it is the account's bag (research R11).
 */
export async function createCart(token?: string): Promise<string | null> {
  const reply = await send(
    "/store/carts",
    "POST",
    "en",
    {},
    token === undefined ? {} : { authorization: `Bearer ${token}` },
  );
  return cartSchema.safeParse(reply?.answer).data?.cart.id ?? null;
}

/** The bag check: today's prices, the lines that can no longer be ordered, the totals. */
export async function checkBag(id: string, locale: Locale): Promise<BagResult> {
  return bagOf(await send(`${cartPath(id)}/check`, "POST", locale, {}));
}

/** Adds a piece; the backend answers the bag. */
export async function addToBag(id: string, line: NewLine, locale: Locale): Promise<BagResult> {
  return bagOf(await send(`${cartPath(id)}/bag-lines`, "POST", locale, line));
}

/**
 * A line's new quantity, 0 removing it, then the bag checked. A line another tab removed (404)
 * leaves the bag as it is (spec edge cases).
 */
export async function changeLine(
  id: string,
  lineId: string,
  quantity: number,
  locale: Locale,
): Promise<BagResult> {
  const path = `${cartPath(id)}/line-items/${encodeURIComponent(lineId)}`;
  const reply =
    quantity === 0
      ? await send(path, "DELETE", locale)
      : await send(path, "POST", locale, { quantity });
  if (reply === null || reply.status >= 500) return TRY_AGAIN;
  if (reply.status >= 400 && reply.status !== 404) {
    return { refused: codeOf(reply), status: reply.status };
  }
  return checkBag(id, locale);
}

/**
 * The shopper's one code, replacing theirs (contracts/store-api.md "coupon"); a refusal leaves the
 * bag as it was. `client` is the shopper's address, for the limit of tries per address.
 */
export async function applyCode(
  id: string,
  code: string,
  locale: Locale,
  client: string | null = null,
): Promise<BagResult> {
  return bagOf(
    await send(
      `${cartPath(id)}/coupon`,
      "POST",
      locale,
      { code },
      client === null ? {} : { "x-forwarded-for": client },
    ),
  );
}

/** Takes the shopper's code off; a free-delivery offer that fits stays. */
export async function removeCode(id: string, locale: Locale): Promise<BagResult> {
  return bagOf(await send(`${cartPath(id)}/coupon`, "DELETE", locale));
}
