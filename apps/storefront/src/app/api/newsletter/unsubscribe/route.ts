// Unsubscribing (feature 003, FR-039, contracts/routes.md): sent by the unsubscribe page from the
// browser as it opens, with the address and key from the welcome's link, so a mail scanner opening
// the link unsubscribes nobody. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { localeOf } from "@/lib/bag/handler";
import { unsubscribe } from "@/lib/newsletter/backend";

const asked = z.object({ email: z.string().max(254), key: z.string().max(100) });

export async function POST(request: NextRequest): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const result = await unsubscribe(body.data.email, body.data.key, localeOf(request));
  if (result !== "done") return refusal(result.refused, result.status);
  return NextResponse.json({}, { headers: NO_STORE });
}
