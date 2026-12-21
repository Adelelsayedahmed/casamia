// A line's quantity, 0 removing it, or the line removed (feature 003, contracts/routes.md). A line
// another tab removed leaves the bag as it is (spec edge cases).
import type { NextRequest } from "next/server";
import { z } from "zod";
import { changeLine } from "@/lib/bag/backend";
import { answer, localeOf, withBag } from "@/lib/bag/handler";

interface Params {
  params: Promise<{ lineId: string }>;
}

// Its limits (0–99) are the backend's to check, and to name.
const asked = z.object({ quantity: z.number() });

export async function PATCH(request: NextRequest, { params }: Params): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return answer({ refused: "quantity", status: 400 });
  const { lineId } = await params;
  const locale = localeOf(request);
  return answer(await withBag(request, (id) => changeLine(id, lineId, body.data.quantity, locale)));
}

export async function DELETE(request: NextRequest, { params }: Params): Promise<Response> {
  const { lineId } = await params;
  const locale = localeOf(request);
  return answer(await withBag(request, (id) => changeLine(id, lineId, 0, locale)));
}
