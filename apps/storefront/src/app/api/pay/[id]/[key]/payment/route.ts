// The return page's question about a payment the team asked for (feature 004, contracts/routes.md):
// "paid", "pending", "failed" or "none". Nothing in the address Paymob sent the customer back with
// is read or passed on: only Paymob, asked by the backend, says a payment was made. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { localeOf } from "@/lib/bag/handler";
import { readRequestState } from "@/lib/pay/backend";

const headers = { "cache-control": "no-store" };

interface Context {
  params: Promise<{ id: string; key: string }>;
}

export async function GET(request: NextRequest, { params }: Context): Promise<Response> {
  const { id, key } = await params;
  const result = await readRequestState(id, key, localeOf(request));
  if ("refused" in result) {
    return NextResponse.json({ error: result.refused }, { status: result.status, headers });
  }
  return NextResponse.json(result, { headers });
}
