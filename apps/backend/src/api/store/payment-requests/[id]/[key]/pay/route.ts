import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../../../../lib/bag-answers";
import { allows, type LimitCache, record, START_PAYMENT } from "../../../../../../lib/limits";
import { underOrderLock } from "../../../../../../lib/order-lock";
import { type OrderRecord, readOrder } from "../../../../../../lib/order-view";
import { payPage, requestOf } from "../../../../../../lib/pay-page";
import { statusNow } from "../../../../../../lib/payment-requests";
import { PaymobUnavailable } from "../../../../../../modules/paymob/client";
import { askAbout } from "../../../../../../workflows/pay-online/ask";
import { finishRecording } from "../../../../../../workflows/request-payment/confirm";
import {
  pageOpen,
  type RequestToPay,
  unanswered,
} from "../../../../../../workflows/request-payment/read";
import { startRequestPayment } from "../../../../../../workflows/request-payment/start-payment";

/**
 * "Pay" on a payment request's page (feature 004, FR-008, contracts/store-api.md): Paymob's page for
 * the request's amount, the same one while it is open. Once it has closed, Paymob is asked first
 * whether it was paid, so nobody pays twice. Refused once the request is paid, ended or replaced, or
 * its order cancelled, with what the page shows now. 10 an hour per request.
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const found = await requestOf(req);
  if (found === null) {
    refuse(res, "no_request");
    return;
  }
  const cache = req.scope.resolve<LimitCache>(Modules.CACHE);
  if (!(await allows(cache, START_PAYMENT, found.id))) {
    refuse(res, "too_many_payments");
    return;
  }
  await record(cache, START_PAYMENT, found.id);
  try {
    await finishRecording(req.scope, found);
    for (const attempt of unanswered(found.payment_collection.payment_sessions)) {
      if (!pageOpen(attempt)) await askAbout(req.scope, attempt);
    }
    const started = await underOrderLock(req.scope, found.order.id, async () => {
      // Read again under the lock: it may have been paid or replaced meanwhile.
      const request = (await requestOf(req)) as RequestToPay;
      const order = (await readOrder(req.scope, request.order.id)) as OrderRecord;
      if (statusNow(request) !== "waiting" || order.status === "canceled") return null;
      return startRequestPayment(req.scope, request, order);
    });
    if (started === null) {
      refuse(res, "link_ended", {
        page: await payPage(req.scope, (await requestOf(req)) as RequestToPay),
      });
      return;
    }
    res.status(201).json(started);
  } catch (error) {
    if (!(error instanceof PaymobUnavailable)) throw error;
    refuse(res, "online_unavailable");
  }
}
