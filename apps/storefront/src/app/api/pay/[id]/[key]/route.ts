// "Pay" on the page of a payment the team asked for (feature 004, contracts/routes.md): answers
// Paymob's page for the amount, the same one while it is open, or why not. The request's id and key
// are its link; the page's language comes as `?locale=`. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { localeOf } from "@/lib/bag/handler";
import { startPayment } from "@/lib/pay/backend";

const headers = { "cache-control": "no-store" };

interface Context {
  params: Promise<{ id: string; key: string }>;
}

export async function POST(request: NextRequest, { params }: Context): Promise<Response> {
  const { id, key } = await params;
  const result = await startPayment(id, key, localeOf(request));
  if ("refused" in result) {
    return NextResponse.json({ error: result.refused }, { status: result.status, headers });
  }
  return NextResponse.json(result, { headers });
}
