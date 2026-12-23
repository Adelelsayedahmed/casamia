// Adds a saved address (feature 003, FR-035, contracts/routes.md), and answers the account's
// addresses, the default first. Signed out: 401. Never cached.
import type { NextRequest } from "next/server";
import { addAddress } from "@/lib/account/backend";
import { refusal } from "@/lib/account/handler";
import { addressInputSchema } from "@/lib/account/schema";
import { tokenOf } from "@/lib/account/session";
import { addressesAfter } from "./answer";

export async function POST(request: NextRequest): Promise<Response> {
  const token = tokenOf(request);
  if (token === undefined) return refusal("signed_out", 401);
  const body = addressInputSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const { isDefault, ...address } = body.data;
  return addressesAfter(token, await addAddress(token, address, isDefault));
}
