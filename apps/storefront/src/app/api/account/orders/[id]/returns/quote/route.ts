// What the customer gets back for the pieces picked on one of the account's orders (feature 005,
// FR-036, contracts/routes.md), as the order page's. Signed out: 401.
import type { NextRequest } from "next/server";
import { accountReturnsPath, bearer } from "@/lib/account/backend";
import { refusal } from "@/lib/account/handler";
import { tokenOf } from "@/lib/account/session";
import { quoteReturn } from "@/lib/checkout/returns";

interface Context {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: Context): Promise<Response> {
  const token = tokenOf(request);
  if (token === undefined) return refusal("signed_out", 401);
  return quoteReturn(request, accountReturnsPath((await params).id), bearer(token));
}
