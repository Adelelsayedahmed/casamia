// Checkout's contact and address saved on the bag (feature 003, contracts/routes.md): the fee of
// the governorate picked is set, and the bag answered with it. Without a bag there is nothing to
// check out (`no_bag`); none is made.
import type { NextRequest } from "next/server";
import { answer, localeOf } from "@/lib/bag/handler";
import { bagIdOf } from "@/lib/bag/cookies";
import { saveDetails } from "@/lib/checkout/backend";
import { detailsSchema } from "@/lib/checkout/details";

export async function POST(request: NextRequest): Promise<Response> {
  const body = detailsSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return answer({ refused: "invalid", status: 400 });
  const id = bagIdOf(request);
  if (id === undefined) return answer({ refused: "no_bag", status: 404 });
  return answer(await saveDetails(id, body.data, localeOf(request)));
}
