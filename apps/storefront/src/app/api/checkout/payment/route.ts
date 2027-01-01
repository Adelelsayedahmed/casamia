// The return page's question (feature 004, contracts/routes.md, research R6): where the bag's
// payment stands. Placed, it answers the order page's address and both bag cookies go; otherwise
// "pending", "failed" or "none". Nothing in the address Paymob sent the shopper back with is read
// or passed on: only Paymob, asked by the backend, says a payment was made. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { localeOf } from "@/lib/bag/handler";
import { bagIdOf } from "@/lib/bag/cookies";
import { readPayment } from "@/lib/checkout/backend";
import { placedAnswer } from "@/lib/checkout/placed";

const headers = { "cache-control": "no-store" };

export async function GET(request: NextRequest): Promise<Response> {
  const id = bagIdOf(request);
  if (id === undefined) return NextResponse.json({ error: "no_bag" }, { status: 404, headers });
  const locale = localeOf(request);
  const result = await readPayment(id, locale);
  if ("refused" in result) {
    return NextResponse.json({ error: result.refused }, { status: result.status, headers });
  }
  if (result.state === "placed") return placedAnswer(request, locale, result, { state: "placed" });
  return NextResponse.json({ state: result.state }, { headers });
}
