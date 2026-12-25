import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { payPage, requestOf } from "../../../../../lib/pay-page";

/**
 * What a payment request's link shows (feature 004, contracts/store-api.md): waiting, paid, ended or
 * replaced. A wrong id or key answers the same `not_found`. Never cached.
 */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const request = await requestOf(req);
  if (request === null) {
    refuse(res, "no_request");
    return;
  }
  res.json(await payPage(req.scope, request));
}
