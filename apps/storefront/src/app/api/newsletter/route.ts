// The footer's sign-up (feature 003, FR-038, contracts/routes.md): the address, trimmed, in the
// page's language (`?locale=`), with the shopper's address for the limit per address. The same
// answer for a new and a known address. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { clientOf, localeOf } from "@/lib/bag/handler";
import { signUp } from "@/lib/newsletter/backend";

const asked = z.object({ email: z.string().max(254) });

export async function POST(request: NextRequest): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const result = await signUp(body.data.email.trim(), localeOf(request), clientOf(request));
  if (result !== "done") return refusal(result.refused, result.status);
  return NextResponse.json({}, { headers: NO_STORE });
}
