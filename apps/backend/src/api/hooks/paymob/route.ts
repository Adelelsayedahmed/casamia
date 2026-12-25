import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import type { Logger } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { paymobNow } from "../../../lib/paymob-now";
import { verifyNotice } from "../../../modules/paymob/hmac";
import { handleTransaction } from "../../../workflows/pay-online/handle";

/** The transaction id a notice names, for the log line; nothing else of it is logged (SC-002). */
const idOf = (obj: unknown): string => {
  const id = (obj as { id?: unknown } | null)?.id;
  return Number.isSafeInteger(id) ? String(id) : "?";
};

/**
 * Paymob's notice (contracts/paymob.md "The notice coming in", research R3): verified with the
 * HMAC secret, or refused (401) and logged with its transaction id only; then matched to its
 * attempt and handled once. Answered 200 once verified, whatever the outcome, so Paymob stops
 * sending it: an error inside is logged and left to the inquiry job (research R7).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const logger = req.scope.resolve<Logger>(ContainerRegistrationKeys.LOGGER);
  const body = req.body as { type?: unknown; obj?: unknown } | undefined;
  const paymob = paymobNow();
  if (
    paymob === null ||
    body?.type !== "TRANSACTION" ||
    !verifyNotice(body.obj, req.query.hmac, paymob.settings.hmacSecret)
  ) {
    logger.warn(`paymob_unverified transaction ${idOf(body?.obj)}`);
    res.status(401).json({ code: "unverified", message: "This notice is not from Paymob" });
    return;
  }
  try {
    await handleTransaction(req.scope, body.obj);
  } catch (error) {
    logger.error(`paymob_notice_failed transaction ${idOf(body.obj)}: ${(error as Error).message}`);
  }
  res.status(200).json({ received: true });
}
