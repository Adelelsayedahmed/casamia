// The wishlist (feature 003, FR-036, contracts/routes.md): `GET` gives the saved pieces, for a
// product page's "Save to wishlist"; `POST { productId, next }` saves one and answers the list. A
// guest, or a session that has ended, gets 401 with the sign-in page's address, which saves the
// piece once signed in and comes back to `next`. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { changeWishlist, readWishlist } from "@/lib/account/backend";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { signInAddress } from "@/lib/account/paths";
import { tokenOf } from "@/lib/account/session";
import { localeOf } from "@/lib/bag/handler";

const asked = z.object({ productId: z.string().min(1).max(100), next: z.string().max(2_000) });

export async function GET(request: NextRequest): Promise<Response> {
  const token = tokenOf(request);
  if (token === undefined) return refusal("signed_out", 401);
  const wishlist = await readWishlist(token, localeOf(request));
  if (wishlist === "signed_out") return refusal("signed_out", 401);
  if (wishlist === null) return refusal("try_again", 503);
  return NextResponse.json(wishlist, { headers: NO_STORE });
}

export async function POST(request: NextRequest): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const locale = localeOf(request);
  const { productId, next } = body.data;
  const signIn = () =>
    NextResponse.json(
      { error: "signed_out", address: signInAddress(locale, next, productId) },
      { status: 401, headers: NO_STORE },
    );
  const token = tokenOf(request);
  if (token === undefined) return signIn();
  const result = await changeWishlist(token, productId, true, locale);
  if ("refused" in result) {
    return result.status === 401 ? signIn() : refusal(result.refused, result.status);
  }
  return NextResponse.json(result.wishlist, { headers: NO_STORE });
}
