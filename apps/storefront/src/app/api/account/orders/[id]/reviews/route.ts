// Writes a review of one piece of one of the account's orders (feature 003, FR-041,
// contracts/routes.md), as the order page's, in the page's language (`?locale=`). Signed out: 401.
// Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { writeAccountOrderReview } from "@/lib/account/backend";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { tokenOf } from "@/lib/account/session";
import { localeOf } from "@/lib/bag/handler";
import { reviewBody } from "@/lib/checkout/review-body";

interface Context {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: Context): Promise<Response> {
  const token = tokenOf(request);
  if (token === undefined) return refusal("signed_out", 401);
  const body = reviewBody.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const result = await writeAccountOrderReview(
    token,
    (await params).id,
    body.data,
    localeOf(request),
  );
  if ("refused" in result) return refusal(result.refused, result.status);
  return NextResponse.json(result.order, { status: 201, headers: NO_STORE });
}
