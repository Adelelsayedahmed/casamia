// Writes a review of one piece from an order's private page (feature 003, FR-041,
// contracts/routes.md), as the backend's route, in the page's language (`?locale=`). The order
// comes back with the piece reviewed. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { localeOf } from "@/lib/bag/handler";
import { writeOrderReview } from "@/lib/checkout/backend";
import { reviewBody } from "@/lib/checkout/review-body";
const headers = { "cache-control": "no-store" };

interface Context {
  params: Promise<{ id: string; key: string }>;
}

export async function POST(request: NextRequest, { params }: Context): Promise<Response> {
  const body = reviewBody.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid" }, { status: 400, headers });
  const { id, key } = await params;
  const result = await writeOrderReview(id, key, body.data, localeOf(request));
  if ("refused" in result) {
    return NextResponse.json({ error: result.refused }, { status: result.status, headers });
  }
  return NextResponse.json(result.order, { status: 201, headers });
}
