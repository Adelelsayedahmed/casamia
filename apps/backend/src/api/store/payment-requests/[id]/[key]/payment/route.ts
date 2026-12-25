import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../../../../lib/bag-answers";
import { allows, type LimitCache, PAYMENT_STATE, record } from "../../../../../../lib/limits";
import { requestOf } from "../../../../../../lib/pay-page";
import { type Attempt, attemptOf } from "../../../../../../modules/paymob/attempt";
import { PaymobUnavailable } from "../../../../../../modules/paymob/client";
import { askAbout } from "../../../../../../workflows/pay-online/ask";
import { ASK_AFTER_MS, attemptStart } from "../../../../../../lib/payment-hold";
import {
  pageOpen,
  type RequestToPay,
  unanswered,
} from "../../../../../../workflows/request-payment/read";

/**
 * Where a requested payment stands, for the page Paymob sends the customer back to (feature 004,
 * contracts/store-api.md): `paid`, `pending` until Paymob answers, `failed` when declined or its
 * page closed unpaid, `none` before any attempt. As for a bag, nothing in the request is read as an
 * answer: 20 seconds after the attempt started, the shop asks Paymob itself. 60 an hour per request.
 */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const found = await requestOf(req);
  if (found === null) {
    refuse(res, "no_request");
    return;
  }
  const cache = req.scope.resolve<LimitCache>(Modules.CACHE);
  if (!(await allows(cache, PAYMENT_STATE, found.id))) {
    refuse(res, "too_many_asks");
    return;
  }
  await record(cache, PAYMENT_STATE, found.id);
  let request: RequestToPay = found;
  const waiting = unanswered(found);
  if (waiting !== null) {
    const attempt = attemptOf(waiting.data) as Attempt;
    if (Date.now() - attemptStart(attempt.expires_at) >= ASK_AFTER_MS) {
      try {
        await askAbout(req.scope, attempt);
      } catch (error) {
        if (!(error instanceof PaymobUnavailable)) throw error;
      }
      // Requests are removed only with their order, so the one found above is there.
      request = (await requestOf(req)) as RequestToPay;
    }
  }
  if (request.status === "paid") {
    res.json({ state: "paid" });
    return;
  }
  const open = unanswered(request);
  if (open !== null && pageOpen(open)) {
    res.json({ state: "pending" });
    return;
  }
  res.json({ state: request.payment_collection.payment_sessions.length > 0 ? "failed" : "none" });
}
