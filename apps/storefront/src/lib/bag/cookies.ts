// The bag's two cookies (feature 003, research R2, contracts/routes.md "Cookies"): the cart id,
// which scripts cannot read, and the count for the header's "Bag (n)", which they can. Both live
// 30 days, renewed whenever the storefront answers the bag.
import type { NextRequest, NextResponse } from "next/server";
import { readEnv } from "@/lib/env";
import { BAG_COOKIE, COUNT_COOKIE } from "./count";

export { BAG_COOKIE, COUNT_COOKIE };
const THIRTY_DAYS = 30 * 24 * 60 * 60;

/** The bag's cart id from the shopper's cookie. */
export const bagIdOf = (request: NextRequest): string | undefined =>
  request.cookies.get(BAG_COOKIE)?.value;

/** Writes both cookies on an answer: `Secure` when the site is served over https. */
export function keepBag(response: NextResponse, bag: { id: string; count: number }): NextResponse {
  const options = {
    path: "/",
    sameSite: "lax" as const,
    secure: readEnv(process.env).siteUrl.startsWith("https://"),
    maxAge: THIRTY_DAYS,
  };
  response.cookies.set(BAG_COOKIE, bag.id, { ...options, httpOnly: true });
  response.cookies.set(COUNT_COOKIE, String(bag.count), { ...options, httpOnly: false });
  return response;
}
