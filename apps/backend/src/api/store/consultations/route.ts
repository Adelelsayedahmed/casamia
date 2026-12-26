import { toE164 } from "@casamia/phone";
import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../lib/bag-answers";
import { book } from "../../../lib/consultations";
import { allows, CONSULTATIONS, record } from "../../../lib/limits";
import { clientAddress } from "../carts/[id]/answer-bag";
import { Book } from "./validators";

/**
 * Keeps a booking from the site (contracts/store-api.md "Consultations", FR-022), waiting for the
 * team's call; the worker emails the team and the visitor (subscribers/consultation.ts). A time that
 * became full meanwhile is refused with the times as they are now. Past 10 an hour from one address
 * it is `too_many` (FR-027). The answer is the booking's id alone.
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = Book.safeParse(req.body);
  const mobile = body.success ? await toE164(body.data.mobile) : null;
  if (!body.success || mobile === null) {
    refuse(res, "invalid");
    return;
  }
  const cache = req.scope.resolve(Modules.CACHE);
  const address = clientAddress(req);
  if (!(await allows(cache, CONSULTATIONS, address))) {
    refuse(res, "too_many_bookings");
    return;
  }
  await record(cache, CONSULTATIONS, address);
  const kept = await book(req.scope, { ...body.data, mobile });
  if ("refused" in kept) {
    refuse(res, kept.refused, kept.days === undefined ? {} : { days: kept.days });
    return;
  }
  res.status(201).json(kept);
}
