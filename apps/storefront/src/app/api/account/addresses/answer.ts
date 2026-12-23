// The account's addresses after a change (feature 003, FR-035): the list, or why not. A field to
// fix comes back as `fields`; a token that no longer works, as `signed_out`.
import { NextResponse } from "next/server";
import { type AddressResult, readAddresses } from "@/lib/account/backend";
import { NO_STORE, refusal } from "@/lib/account/handler";

export async function addressesAfter(token: string, result: AddressResult): Promise<Response> {
  if (result !== "saved") {
    if (result.status === 401) return refusal("signed_out", 401);
    const { refused, status, fields } = result;
    return NextResponse.json({ error: refused, fields }, { status, headers: NO_STORE });
  }
  const addresses = await readAddresses(token);
  if (addresses === "signed_out") return refusal("signed_out", 401);
  if (addresses === null) return refusal("try_again", 503);
  return NextResponse.json(addresses, { headers: NO_STORE });
}
