// Places the bag as an order to pay on delivery (feature 003, contracts/routes.md, research R7):
// only the total the shopper saw and the page's language are sent. Placed, it answers the order
// page's address and both bag cookies go, so "Bag (n)" reads 0. Refused, the cookies stay, and a
// changed bag or the fields to fix come back with the code. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { localeOf } from "@/lib/bag/handler";
import { BAG_COOKIE, bagIdOf, COUNT_COOKIE } from "@/lib/bag/cookies";
import { placeOrder } from "@/lib/checkout/backend";

const asked = z.object({ expectedTotal: z.number().int().min(0) });
const headers = { "cache-control": "no-store" };

/** The shopper's address as the proxy in front of the storefront saw it: the first one listed. */
const clientOf = (request: NextRequest): string | null =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

export async function POST(request: NextRequest): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid" }, { status: 400, headers });
  const id = bagIdOf(request);
  if (id === undefined) return NextResponse.json({ error: "no_bag" }, { status: 404, headers });
  const locale = localeOf(request);
  const result = await placeOrder(id, body.data.expectedTotal, locale, clientOf(request));
  if ("refused" in result) {
    const { refused, status, ...more } = result;
    return NextResponse.json({ error: refused, ...more }, { status, headers });
  }
  const { orderId, pageKey } = result.placed;
  const response = NextResponse.json(
    {
      address: `/${locale}/orders/${encodeURIComponent(orderId)}/${encodeURIComponent(pageKey)}?placed=1`,
    },
    { headers },
  );
  response.cookies.delete(BAG_COOKIE);
  response.cookies.delete(COUNT_COOKIE);
  return response;
}
