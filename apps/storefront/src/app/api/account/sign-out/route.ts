// Signs out (feature 003, contracts/routes.md): the session's cookies and the bag's go, so the
// device keeps nothing of the account. The account's bag stays the account's, for its next
// sign-in. Never cached.
import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/account/handler";
import { dropSession } from "@/lib/account/session";

export function POST(): Response {
  return dropSession(NextResponse.json({}, { headers: NO_STORE }));
}
