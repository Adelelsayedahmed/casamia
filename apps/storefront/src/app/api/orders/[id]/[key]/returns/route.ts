// Asks to return pieces of an order from its private page (feature 005, FR-036, contracts/routes.md):
// the order's id and key are its link. The page's language comes as `?locale=`.
import type { NextRequest } from "next/server";
import { orderReturnsPath } from "@/lib/checkout/backend";
import { askReturn } from "@/lib/checkout/returns";

interface Context {
  params: Promise<{ id: string; key: string }>;
}

export async function POST(request: NextRequest, { params }: Context): Promise<Response> {
  const { id, key } = await params;
  return askReturn(request, orderReturnsPath(id, key));
}
