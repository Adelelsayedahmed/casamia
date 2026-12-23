// The signed-in customer's session (feature 003, research R10, contracts/routes.md "Cookies"):
// Medusa's token in a cookie scripts cannot read, for 30 days, and one they can read that says
// someone is signed in, for "Save to wishlist" on pages that are the same for everyone. Signing
// out drops both, and the bag's, so a shared computer keeps nothing of the account.
import type { NextRequest, NextResponse } from "next/server";
import { BAG_COOKIE, COUNT_COOKIE } from "@/lib/bag/count";
import { readEnv } from "@/lib/env";
import { SIGNED_IN_COOKIE } from "./signed-in";

export const SESSION_COOKIE = "casamia_session";
export { SIGNED_IN_COOKIE };
const THIRTY_DAYS = 30 * 24 * 60 * 60;

/** The customer's token from the request's cookie. */
export const tokenOf = (request: NextRequest): string | undefined =>
  request.cookies.get(SESSION_COOKIE)?.value;

/** Writes both session cookies: `Secure` when the site is served over https. */
export function keepSession(response: NextResponse, token: string): NextResponse {
  const options = {
    path: "/",
    sameSite: "lax" as const,
    secure: readEnv(process.env).siteUrl.startsWith("https://"),
    maxAge: THIRTY_DAYS,
  };
  response.cookies.set(SESSION_COOKIE, token, { ...options, httpOnly: true });
  response.cookies.set(SIGNED_IN_COOKIE, "1", { ...options, httpOnly: false });
  return response;
}

/** Drops the session and the bag: the next bag is a new one. */
export function dropSession(response: NextResponse): NextResponse {
  for (const name of [SESSION_COOKIE, SIGNED_IN_COOKIE, BAG_COOKIE, COUNT_COOKIE]) {
    response.cookies.delete(name);
  }
  return response;
}

/** The customer a token carries; "" before the account is made (or for a token it can't read). */
export function actorOf(token: string): string {
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()) as {
      actor_id?: unknown;
    };
    return typeof claims.actor_id === "string" ? claims.actor_id : "";
  } catch {
    return "";
  }
}
