// Asks to cancel one of the account's orders (feature 003, FR-024, contracts/routes.md), as the
// order page's: the reason is optional, up to 1,000 characters, and the order comes back in the
// page's language (`?locale=`). Signed out: 401. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { askToCancelAccountOrder } from "@/lib/account/backend";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { tokenOf } from "@/lib/account/session";
import { localeOf } from "@/lib/bag/handler";

const asked = z.object({ reason: z.string().max(1_000).optional() });

interface Context {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: Context): Promise<Response> {
  const token = tokenOf(request);
  if (token === undefined) return refusal("signed_out", 401);
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const result = await askToCancelAccountOrder(
    token,
    (await params).id,
    body.data.reason,
    localeOf(request),
  );
  if ("refused" in result) return refusal(result.refused, result.status);
  return NextResponse.json(result.order, { status: 201, headers: NO_STORE });
}
