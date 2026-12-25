import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../../../../lib/bag-answers";
import { allows, type LimitCache, PAYMENT_STATE, record } from "../../../../../../lib/limits";
import { requestOf } from "../../../../../../lib/pay-page";
import { PaymobUnavailable } from "../../../../../../modules/paymob/client";
import { askAbout } from "../../../../../../workflows/pay-online/ask";
import { finishRecording } from "../../../../../../workflows/request-payment/confirm";
import {
  askedOnReturn,
  pageOpen,
  type RequestToPay,
  unanswered,
} from "../../../../../../workflows/request-payment/read";

/**
 * Where a requested payment stands, for the page Paymob sends the customer back to (feature 004,
 * contracts/store-api.md): `paid`, `pending` until Paymob answers, `failed` when declined or its
 * page closed unpaid, `none` before any attempt. As for a bag, nothing in the request is read as an
 * answer: 20 seconds after the attempt started, or on one just declined, the shop asks Paymob
 * itself. 240 an hour per request.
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
  await finishRecording(req.scope, found);
  try {
    for (const attempt of askedOnReturn(found.payment_collection.payment_sessions)) {
      await askAbout(req.scope, attempt);
    }
  } catch (error) {
    if (!(error instanceof PaymobUnavailable)) throw error;
  }
  // Requests are removed only with their order, so the one found above is there.
  const request = (await requestOf(req)) as RequestToPay;
  if (request.status === "paid") {
    res.json({ state: "paid" });
    return;
  }
  const { payment_sessions } = request.payment_collection;
  if (unanswered(payment_sessions).some((attempt) => pageOpen(attempt))) {
    res.json({ state: "pending" });
    return;
  }
  res.json({ state: payment_sessions.length > 0 ? "failed" : "none" });
}
