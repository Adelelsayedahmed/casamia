// Places the bag as an order to pay on delivery (feature 003, contracts/routes.md, research R7):
// only the total the shopper saw and the page's language are sent. Placed, it answers the order
// page's address and both bag cookies go, so "Bag (n)" reads 0. Refused, the cookies stay, and a
// changed bag or the fields to fix come back with the code. Signed in, "Save this address for next
// time" sends the address too, saved to the account once the order is placed (FR-035); an address
// that could not be saved leaves the order as it is. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { addAddress } from "@/lib/account/backend";
import { addressInputSchema } from "@/lib/account/schema";
import { tokenOf } from "@/lib/account/session";
import { clientOf, localeOf } from "@/lib/bag/handler";
import { BAG_COOKIE, bagIdOf, COUNT_COOKIE } from "@/lib/bag/cookies";
import { placeOrder } from "@/lib/checkout/backend";

const asked = z.object({
  expectedTotal: z.number().int().min(0),
  saveAddress: addressInputSchema.optional(),
});
const headers = { "cache-control": "no-store" };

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
  const token = tokenOf(request);
  if (body.data.saveAddress !== undefined && token !== undefined) {
    const { isDefault, ...address } = body.data.saveAddress;
    const saved = await addAddress(token, address, isDefault);
    if (saved !== "saved") console.error(`The address was not saved: ${saved.refused}`);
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
