// The shopper's one code (feature 003, US5, contracts/routes.md): applied, replacing theirs, or
// taken off. Each answers the whole bag, or why the code was refused.
import type { NextRequest } from "next/server";
import { z } from "zod";
import { applyCode, removeCode } from "@/lib/bag/backend";
import { answer, clientOf, localeOf, withBag } from "@/lib/bag/handler";

// Its case and spaces are the backend's to tidy.
const asked = z.object({ code: z.string().max(100) });

export async function POST(request: NextRequest): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return answer({ refused: "invalid", status: 400 });
  const locale = localeOf(request);
  const client = clientOf(request);
  return answer(await withBag(request, (id) => applyCode(id, body.data.code, locale, client)));
}

export async function DELETE(request: NextRequest): Promise<Response> {
  const locale = localeOf(request);
  return answer(await withBag(request, (id) => removeCode(id, locale)));
}
