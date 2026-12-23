// What the bag's route handlers share (feature 003, contracts/routes.md): the page's language, the
// shopper's bag to work on, and the answer with both cookies renewed.
import { type NextRequest, NextResponse } from "next/server";
import type { Locale } from "@/i18n/locales";
import { type BagResult, createCart, TRY_AGAIN } from "./backend";
import { accountBag } from "@/lib/account/backend";
import { tokenOf } from "@/lib/account/session";
import { bagIdOf, keepBag } from "./cookies";

/** The shopper's address as the proxy in front of the storefront saw it: the first one listed. */
export const clientOf = (request: NextRequest): string | null =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

/** The page's language, sent as `?locale=`; English otherwise. */
export const localeOf = (request: NextRequest): Locale =>
  request.nextUrl.searchParams.get("locale") === "ar" ? "ar" : "en";

/**
 * Runs `work` on the shopper's bag. Without a bag, or when the cookie's bag is gone or was ordered
 * (`no_bag`), a signed-in customer's goes to the account's open bag (research R11, which may have
 * been made on another device), and otherwise a new one is made first, the account's when signed
 * in.
 */
export async function withBag(
  request: NextRequest,
  work: (id: string) => Promise<BagResult>,
): Promise<BagResult> {
  const known = bagIdOf(request);
  if (known !== undefined) {
    const result = await work(known);
    if (!("refused" in result) || result.refused !== "no_bag") return result;
  }
  const token = tokenOf(request);
  const own = token === undefined ? null : await accountBag(token);
  const id = own !== null && own !== known ? own : await createCart(token);
  return id === null ? TRY_AGAIN : work(id);
}

/**
 * The bag with both cookies renewed, or `{ error }` (with a code's minimum when that is why) with
 * the cookies left alone. Never cached.
 */
export function answer(result: BagResult): NextResponse {
  const headers = { "cache-control": "no-store" };
  if ("refused" in result) {
    return NextResponse.json(
      { error: result.refused, minOrder: result.minOrder },
      { status: result.status, headers },
    );
  }
  return keepBag(NextResponse.json(result.bag, { headers }), result.bag);
}
