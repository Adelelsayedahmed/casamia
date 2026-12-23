// Changes or deletes a saved address (feature 003, FR-035, contracts/routes.md), and answers the
// account's addresses, the default first. Another account's address is not found; signed out:
// 401. Never cached.
import type { NextRequest } from "next/server";
import { deleteAddress, editAddress } from "@/lib/account/backend";
import { refusal } from "@/lib/account/handler";
import { addressInputSchema } from "@/lib/account/schema";
import { tokenOf } from "@/lib/account/session";
import { addressesAfter } from "../answer";

interface Context {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: Context): Promise<Response> {
  const token = tokenOf(request);
  if (token === undefined) return refusal("signed_out", 401);
  const body = addressInputSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const { isDefault, ...address } = body.data;
  return addressesAfter(token, await editAddress(token, (await params).id, address, isDefault));
}

export async function DELETE(request: NextRequest, { params }: Context): Promise<Response> {
  const token = tokenOf(request);
  if (token === undefined) return refusal("signed_out", 401);
  return addressesAfter(token, await deleteAddress(token, (await params).id));
}
