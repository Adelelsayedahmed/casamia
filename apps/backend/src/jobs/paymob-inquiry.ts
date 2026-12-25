// Every 5 minutes, the shop asks Paymob about each bag held for more than 2 minutes (feature 004,
// research R7): a payment whose notice was lost places its order, and a hold past its end with
// nothing paid is ended, its pieces and code use given back. Paymob unreachable: the hold waits for
// the next run. A payment the team asked for is asked about the same way (phase 3).
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { attemptStart, holdOf, startedAt, stillOpen } from "../lib/payment-hold";
import { PaymobUnavailable } from "../modules/paymob/client";
import { BAG_WAIT } from "../lib/bag-wait";
import { underOrderLock } from "../lib/order-lock";
import { type Attempt, attemptOf } from "../modules/paymob/attempt";
import { askAbout, askAboutHold } from "../workflows/pay-online/ask";
import { requestAttemptOver } from "../workflows/request-payment/confirm";
import {
  pageOpen,
  readRequest,
  type RequestToPay,
  unanswered,
} from "../workflows/request-payment/read";
import { endHold, readHoldCart } from "../workflows/pay-online/hold";
import { PAYMOB } from "../workflows/seed/ensure-region";

const ASK_AFTER_MS = 2 * 60_000;

/** The bags, and the payments the team asked for, with a Paymob attempt still open. */
async function openAttempts(
  container: MedusaContainer,
): Promise<{ bags: string[]; requests: string[] }> {
  const sessions = (
    await container
      .resolve(Modules.PAYMENT)
      .listPaymentSessions(
        { provider_id: PAYMOB },
        { select: ["payment_collection_id", "status"], take: null },
      )
  ).filter((session) => session.status === "pending");
  if (sessions.length === 0) return { bags: [], requests: [] };
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "payment_collection",
    fields: ["cart.id", "payment_request.id"],
    filters: { id: [...new Set(sessions.map((s) => s.payment_collection_id))] },
  });
  // Every Paymob attempt is made for a bag (D29) or a payment the team asked for (D31).
  const payees = data as {
    cart?: { id: string } | null;
    payment_request?: { id: string } | null;
  }[];
  return {
    bags: payees.flatMap(({ cart }) => (cart ? [cart.id] : [])),
    requests: payees.flatMap(({ payment_request: r }) => (r ? [r.id] : [])),
  };
}

/**
 * Asks about a requested payment's attempt (feature 004 phase 3): paid, it is recorded; its page
 * closed unpaid, the attempt is over and the customer may start another.
 */
async function askAboutRequest(
  container: MedusaContainer,
  requestId: string,
  logger: Logger,
): Promise<void> {
  const request = await readRequest(container, requestId);
  const session = request === null ? null : unanswered(request);
  if (request === null || session === null) return;
  const attempt = attemptOf(session.data) as Attempt;
  if (Date.now() - attemptStart(attempt.expires_at) < ASK_AFTER_MS) return;
  try {
    await askAbout(container, attempt);
  } catch (error) {
    if (!(error instanceof PaymobUnavailable)) throw error;
    logger.warn(`paymob_inquiry_unavailable request ${requestId}: asked again next run`);
    return;
  }
  await underOrderLock(container, request.order.id, async () => {
    const left = unanswered((await readRequest(container, requestId)) as RequestToPay);
    if (left !== null && !pageOpen(left)) await requestAttemptOver(container, left);
  });
}

export async function askAboutHolds(container: MedusaContainer): Promise<void> {
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER);
  const { bags, requests } = await openAttempts(container);
  for (const requestId of requests) await askAboutRequest(container, requestId, logger);
  for (const cartId of bags) {
    const hold = holdOf((await readHoldCart(container, cartId))?.metadata);
    if (hold === null || Date.now() - startedAt(hold) < ASK_AFTER_MS) continue;
    try {
      await askAboutHold(container, cartId);
    } catch (error) {
      if (!(error instanceof PaymobUnavailable)) throw error;
      logger.warn(`paymob_inquiry_unavailable bag ${cartId}: asked again next run`);
      continue;
    }
    await container.resolve(Modules.LOCKING).execute(
      cartId,
      async () => {
        const cart = await readHoldCart(container, cartId);
        const left = holdOf(cart?.metadata);
        if (cart !== null && left !== null && !stillOpen(left)) {
          await endHold(container, cart, { cancel: true });
        }
      },
      { timeout: BAG_WAIT },
    );
  }
}

export default async function paymobInquiryJob(container: MedusaContainer): Promise<void> {
  await askAboutHolds(container);
}

export const config = { name: "paymob-inquiry", schedule: "*/5 * * * *" };
