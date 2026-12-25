// Every 5 minutes, the shop asks Paymob about each attempt to pay older than 2 minutes that it has
// not answered (feature 004, research R7): a payment whose notice was lost places its bag's order,
// or is recorded on the order whose team asked for it (phase 3); an attempt whose page closed unpaid
// is over, its bag's pieces and code use given back. An attempt declined or let go of is asked about
// until shortly after its page's end too, as Paymob's page lets the shopper try again. A payment
// whose recording was cut off is finished. Then it asks about each refund still on its way (phase 4).
// Paymob unreachable: asked again next run. One that goes wrong is logged and never keeps the others
// waiting.
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import { BAG_WAIT } from "../lib/bag-wait";
import { underOrderLock } from "../lib/order-lock";
import { attemptStart, holdOf, stillOpen } from "../lib/payment-hold";
import { type Attempt, attemptOf } from "../modules/paymob/attempt";
import { PaymobUnavailable } from "../modules/paymob/client";
import { askAbout } from "../workflows/pay-online/ask";
import { endHold, type HoldCart, paymobSessions, readHoldCart } from "../workflows/pay-online/hold";
import { endOverdue, finishRecording } from "../workflows/request-payment/confirm";
import { readRequest, type RequestToPay } from "../workflows/request-payment/read";
import { askAboutRefunds } from "../workflows/refund/paymob";
import { PAYMOB } from "../workflows/seed/ensure-region";

const ASK_AFTER_MS = 2 * 60_000;
/** How long after its page's end an attempt already answered is still asked about: three runs. */
const LATE_MS = 15 * 60_000;
/** How far back attempts already answered are looked at: a payment cut off is found by then. */
const ANSWERED_MS = 2 * 24 * 3_600_000;

interface JobSession {
  id: string;
  status: PaymentSessionStatus;
  data: Record<string, unknown> | null;
  /** What the attempt is for: a bag (D29) or a payment the team asked for (D31). */
  payment_collection: { cart?: { id: string } | null; payment_request?: { id: string } | null };
}

/** The attempts still open, and the ones answered lately. */
async function attemptsToCheck(container: MedusaContainer): Promise<JobSession[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "payment_session",
    fields: [
      "id",
      "status",
      "data",
      "payment_collection.id",
      "payment_collection.cart.id",
      "payment_collection.payment_request.id",
    ],
    filters: {
      provider_id: PAYMOB,
      $or: [
        { status: PaymentSessionStatus.PENDING },
        {
          status: [
            PaymentSessionStatus.CANCELED,
            PaymentSessionStatus.AUTHORIZED,
            PaymentSessionStatus.CAPTURED,
          ],
          created_at: { $gte: new Date(Date.now() - ANSWERED_MS) },
        },
      ],
    },
  });
  const sessions: unknown[] = data;
  return sessions as JobSession[];
}

/** Whether Paymob may still have something to say about the attempt, and long enough has passed. */
function dueNow({ status }: JobSession, { expires_at }: Attempt): boolean {
  if (Date.now() - attemptStart(expires_at) < ASK_AFTER_MS) return false;
  return status === PaymentSessionStatus.PENDING || Date.now() < Date.parse(expires_at) + LATE_MS;
}

/** Ends a bag's hold past its end, or its attempts nobody can pay on with no hold left. */
async function endOverdueBag(container: MedusaContainer, cartId: string): Promise<void> {
  await container.resolve(Modules.LOCKING).execute(
    cartId,
    async () => {
      // A bag is never deleted.
      const cart = (await readHoldCart(container, cartId)) as HoldCart;
      const hold = holdOf(cart.metadata);
      if (hold === null) await endOverdue(container, paymobSessions(cart));
      else if (!stillOpen(hold)) await endHold(container, cart, { cancel: true });
    },
    { timeout: BAG_WAIT },
  );
}

async function endOverdueRequest(container: MedusaContainer, request: RequestToPay): Promise<void> {
  await underOrderLock(container, request.order.id, async () => {
    // Requests are removed only with their order, so the one read before is there.
    const now = (await readRequest(container, request.id)) as RequestToPay;
    await endOverdue(container, now.payment_collection.payment_sessions);
  });
}

/** Checks one attempt: asks Paymob about it, then ends it if nobody can pay on it any more. */
async function checkAttempt(container: MedusaContainer, session: JobSession): Promise<void> {
  const { cart, payment_request } = session.payment_collection;
  const request = payment_request ? await readRequest(container, payment_request.id) : null;
  const attempt = attemptOf(session.data);
  if (
    session.status === PaymentSessionStatus.AUTHORIZED ||
    session.status === PaymentSessionStatus.CAPTURED
  ) {
    if (request !== null) await finishRecording(container, request);
    return;
  }
  if (attempt !== null) {
    if (!dueNow(session, attempt)) return;
    await askAbout(container, attempt);
  }
  if (session.status !== PaymentSessionStatus.PENDING) return;
  if (request !== null) await endOverdueRequest(container, request);
  if (cart) await endOverdueBag(container, cart.id);
}

export async function askAboutAttempts(container: MedusaContainer): Promise<void> {
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER);
  for (const session of await attemptsToCheck(container)) {
    const { cart, payment_request } = session.payment_collection;
    const who = payment_request ? `request ${payment_request.id}` : `bag ${String(cart?.id)}`;
    try {
      await checkAttempt(container, session);
    } catch (error) {
      if (error instanceof PaymobUnavailable) {
        logger.warn(`paymob_inquiry_unavailable ${who}: asked again next run`);
      } else {
        logger.error(`paymob_inquiry_failed ${who}: ${(error as Error).message}`);
      }
    }
  }
}

export default async function paymobInquiryJob(container: MedusaContainer): Promise<void> {
  await askAboutAttempts(container);
  await askAboutRefunds(container);
}

export const config = { name: "paymob-inquiry", schedule: "*/5 * * * *" };
