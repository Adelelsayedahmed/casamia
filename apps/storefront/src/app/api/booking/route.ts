// A consultation booked in the drawer (feature 005, FR-022, contracts/routes.md): sent on in the
// page's language (`?locale=`), with the visitor's address for the limit per address. 201 only once
// the backend kept it; a time that became full meanwhile comes back with the times as they are now.
import { type NextRequest, NextResponse } from "next/server";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { clientOf, localeOf } from "@/lib/bag/handler";
import { book } from "@/lib/booking/backend";
import { bookingSchema } from "@/lib/booking/schema";

export async function POST(request: NextRequest): Promise<Response> {
  const body = bookingSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const result = await book(body.data, localeOf(request), clientOf(request));
  if (result === "done") return NextResponse.json({}, { status: 201, headers: NO_STORE });
  const { refused, status, days } = result;
  return NextResponse.json({ error: refused, days }, { status, headers: NO_STORE });
}
