// The days and times the booking drawer offers (feature 005, research R7, contracts/routes.md):
// asked for each time it opens, never cached, as one fills when the team confirms a booking.
import { type NextRequest, NextResponse } from "next/server";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { localeOf } from "@/lib/bag/handler";
import { readTimes } from "@/lib/booking/backend";

export async function GET(request: NextRequest): Promise<Response> {
  const days = await readTimes(localeOf(request));
  if (days === null) return refusal("try_again", 503);
  return NextResponse.json({ days }, { headers: NO_STORE });
}
