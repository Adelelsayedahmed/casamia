// "Pay on delivery instead" (feature 004, contracts/routes.md): the bag's open payment is let go of
// and the bag answered, free to change. Paid at Paymob after all, the order is placed and its page's
// address answered with `state: "placed"` (a bag has an address of its own), both bag cookies gone.
import type { NextRequest } from "next/server";
import { answer, localeOf } from "@/lib/bag/handler";
import { bagIdOf } from "@/lib/bag/cookies";
import { releasePayment } from "@/lib/checkout/backend";
import { placedAnswer } from "@/lib/checkout/placed";

export async function POST(request: NextRequest): Promise<Response> {
  const id = bagIdOf(request);
  if (id === undefined) return answer({ refused: "no_bag", status: 404 });
  const locale = localeOf(request);
  const result = await releasePayment(id, locale);
  if ("placed" in result) return placedAnswer(request, locale, result.placed, { state: "placed" });
  return answer(result);
}
