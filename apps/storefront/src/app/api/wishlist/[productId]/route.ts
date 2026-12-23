// Removes a piece from the wishlist (feature 003, FR-036, contracts/routes.md), and answers the
// list. Signed out: 401. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { changeWishlist } from "@/lib/account/backend";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { tokenOf } from "@/lib/account/session";
import { localeOf } from "@/lib/bag/handler";

interface Context {
  params: Promise<{ productId: string }>;
}

export async function DELETE(request: NextRequest, { params }: Context): Promise<Response> {
  const token = tokenOf(request);
  if (token === undefined) return refusal("signed_out", 401);
  const result = await changeWishlist(token, (await params).productId, false, localeOf(request));
  if ("refused" in result) return refusal(result.refused, result.status);
  return NextResponse.json(result.wishlist, { headers: NO_STORE });
}
