// The shopper's bag, checked (feature 003, contracts/routes.md): today's prices, the lines that can
// no longer be ordered and the totals, all from the backend.
import type { NextRequest } from "next/server";
import { checkBag } from "@/lib/bag/backend";
import { answer, localeOf, withBag } from "@/lib/bag/handler";

export async function GET(request: NextRequest): Promise<Response> {
  const locale = localeOf(request);
  return answer(await withBag(request, (id) => checkBag(id, locale)));
}
