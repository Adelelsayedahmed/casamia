// Asks to cancel an order from its private page (feature 003, FR-024, contracts/routes.md), as the
// backend's route: the reason is optional, up to 1,000 characters, and the order comes back. The
// order's id and key are its link; the page's language comes as `?locale=`. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { localeOf } from "@/lib/bag/handler";
import { askToCancel } from "@/lib/checkout/backend";

const asked = z.object({ reason: z.string().max(1_000).optional() });
const headers = { "cache-control": "no-store" };

interface Context {
  params: Promise<{ id: string; key: string }>;
}

export async function POST(request: NextRequest, { params }: Context): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid" }, { status: 400, headers });
  const { id, key } = await params;
  const result = await askToCancel(id, key, body.data.reason, localeOf(request));
  if ("refused" in result) {
    return NextResponse.json({ error: result.refused }, { status: result.status, headers });
  }
  return NextResponse.json(result.order, { status: 201, headers });
}
