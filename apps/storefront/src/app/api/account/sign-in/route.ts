// Signs in with an emailed link (feature 003, FR-033, research R10, R11; contracts/routes.md). The
// link's page sends its email and key from the browser, so a mail scanner opening the link uses
// nothing. The first sign-in makes the account. The device's bag joins the account's (or the
// account's open bag comes to this device), a piece asked to be saved goes to the wishlist, and
// the answer says where to go: `next` on this site only, else the account. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  accountBag,
  changeWishlist,
  joinBag,
  makeAccount,
  signInWithLink,
} from "@/lib/account/backend";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { afterSignIn } from "@/lib/account/paths";
import { actorOf, keepSession } from "@/lib/account/session";
import { checkBag } from "@/lib/bag/backend";
import { BAG_COOKIE, bagIdOf, COUNT_COOKIE, keepBag } from "@/lib/bag/cookies";
import { localeOf } from "@/lib/bag/handler";

const asked = z.object({
  email: z.string().max(254),
  key: z.string().max(200),
  next: z.string().max(2_000).optional(),
  save: z.string().max(100).optional(),
});

export async function POST(request: NextRequest): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const email = body.data.email.trim().toLowerCase();
  const locale = localeOf(request);
  const signed = await signInWithLink(email, body.data.key);
  if ("refused" in signed) return refusal(signed.refused, signed.status);
  const token =
    actorOf(signed.token) === "" ? await makeAccount(signed.token, email) : signed.token;
  if (token === null) return refusal("try_again", 503);

  const device = bagIdOf(request);
  const joined = device === undefined ? null : await joinBag(token, device);
  const bagId = joined ?? (await accountBag(token));
  const checked = bagId === null ? null : await checkBag(bagId, locale);
  if (body.data.save !== undefined) await changeWishlist(token, body.data.save, true, locale);

  const response = NextResponse.json(
    { address: afterSignIn(body.data.next, locale) },
    { headers: NO_STORE },
  );
  keepSession(response, token);
  if (checked !== null && "bag" in checked) keepBag(response, checked.bag);
  else if (device !== undefined) {
    // The device's bag is not this account's to keep (another's, or ordered): the next is new.
    response.cookies.delete(BAG_COOKIE);
    response.cookies.delete(COUNT_COOKIE);
  }
  return response;
}
