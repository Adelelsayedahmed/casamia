// Asks for a sign-in link (feature 003, FR-033, contracts/routes.md): the same answer for any
// email, in the page's language (`?locale=`). `next` and `save` go into the link; the backend keeps
// `next` only when it is a path on this site. The shopper's address goes with it, for the limit
// per address. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { askSignInLink } from "@/lib/account/backend";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { clientOf, localeOf } from "@/lib/bag/handler";

const asked = z.object({
  email: z.string().max(254),
  next: z.string().max(2_000).optional(),
  save: z.string().max(100).optional(),
});

export async function POST(request: NextRequest): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const result = await askSignInLink(
    { ...body.data, email: body.data.email.trim(), locale: localeOf(request) },
    clientOf(request),
  );
  if (result !== "sent") return refusal(result.refused, result.status);
  return NextResponse.json({}, { status: 202, headers: NO_STORE });
}
