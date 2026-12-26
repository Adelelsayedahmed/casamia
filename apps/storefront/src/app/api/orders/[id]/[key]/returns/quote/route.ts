// What the customer gets back for the pieces picked on the order's private page (feature 005, FR-036,
// contracts/routes.md), before they send the request. Changes nothing.
import type { NextRequest } from "next/server";
import { orderReturnsPath } from "@/lib/checkout/backend";
import { quoteReturn } from "@/lib/checkout/returns";

interface Context {
  params: Promise<{ id: string; key: string }>;
}

export async function POST(request: NextRequest, { params }: Context): Promise<Response> {
  const { id, key } = await params;
  return quoteReturn(request, orderReturnsPath(id, key));
}
