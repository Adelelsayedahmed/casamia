// A Paymob transaction handled once (feature 004, contracts/paymob.md "Handle once", research R3,
// R4, R7, R9): from a verified notice or from Paymob's answer to the shop's own question, which count
// alike (constitution II, 2.1.0). Matched against the attempt it names, then, under the bag's lock:
// paid places the order or records the payment; declined ends the hold; pending waits. A payment the
// team asked for is handled under its order's lock instead (workflows/request-payment/confirm.ts),
// and so is a refund the team made (workflows/refund/paymob.ts).
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import { poundsFromPiasters } from "../../lib/order-money";
import { holdOf } from "../../lib/payment-hold";
import { type Paymob, paymobNow } from "../../lib/paymob-now";
import { type Attempt, attemptOf, isPaid } from "../../modules/paymob/attempt";
import type { PaymobTransaction } from "../../modules/paymob/client";
import { matches, outcomeOf, paidAttempt, transactionOf } from "../../modules/paymob/transaction";
import { BAG_WAIT } from "../../lib/bag-wait";
import { underOrderLock } from "../../lib/order-lock";
import { requestAttemptOver, requestPaid } from "../request-payment/confirm";
import { readRequest, type RequestSession, type RequestToPay } from "../request-payment/read";
import { handleRefund, type RefundHandled } from "../refund/paymob";
import { PAYMOB } from "../seed/ensure-region";
import { placePaidWorkflow, recordOnOrder } from "./confirm";
import {
  cancelAttempt,
  endHold,
  type HoldCart,
  paymobSessions,
  readHoldCart,
  type SessionRecord,
} from "./hold";

/** What became of a transaction. */
export type Handled =
  | "placed"
  | "recorded"
  | "already"
  | "ended"
  | "waiting"
  | "ignored"
  | "mismatch"
  | "refunded"
  | RefundHandled;

interface FoundSession {
  id: string;
  amount: number;
  data: Record<string, unknown> | null;
  payment_collection_id: string;
}

/** A refund in full made for a transaction with nothing to place it on, kept to make it once. */
const refundedKey = (id: number) => `paymob:refunded:${String(id)}`;
// Paymob sends a notice again within hours, and refuses refunding more than is left anyway. Node's
// timers, which the in-memory cache keeps its entries with, hold at most 24.8 days.
const SEVEN_DAYS = 7 * 24 * 60 * 60;

async function findSession(container: MedusaContainer, id: string): Promise<FoundSession | null> {
  const [session] = await container
    .resolve(Modules.PAYMENT)
    .listPaymentSessions(
      { id, provider_id: PAYMOB },
      { select: ["id", "amount", "data", "payment_collection_id"] },
    );
  return session === undefined ? null : { ...session, amount: Number(session.amount) };
}

/** What a Paymob attempt is for: a bag (D29), or a payment the team asked for (D31). */
async function payeeOf(
  container: MedusaContainer,
  collectionId: string,
): Promise<{ cart?: { id: string } | null; payment_request?: { id: string } | null }> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "payment_collection",
    fields: ["cart.id", "payment_request.id"],
    filters: { id: collectionId },
  });
  return (data as unknown as [Awaited<ReturnType<typeof payeeOf>>])[0];
}

/**
 * A paid transaction with nothing to place it on (its bag changed, research R4): refunded in full
 * through Paymob at once, and logged for the team.
 */
async function refundInFull(
  container: MedusaContainer,
  paymob: Paymob,
  transaction: PaymobTransaction,
  logger: Logger,
  why: string,
): Promise<Handled> {
  const cache = container.resolve(Modules.CACHE);
  if ((await cache.get(refundedKey(transaction.id))) !== null) return "already";
  const amount = poundsFromPiasters(transaction.amount_cents) as number;
  const answer = await paymob.client.refund(transaction.id, amount);
  if (answer.status !== "failed") await cache.set(refundedKey(transaction.id), 1, SEVEN_DAYS);
  logger.warn(
    `paymob_unmatched transaction ${String(transaction.id)} (${why}): refund in full ${answer.status}`,
  );
  return "refunded";
}

/** Handles a paid transaction on its bag, under the bag's lock. */
async function handlePaid(
  container: MedusaContainer,
  paymob: Paymob,
  transaction: PaymobTransaction,
  session: FoundSession,
  cart: HoldCart,
  logger: Logger,
): Promise<Handled> {
  const sessions = paymobSessions(cart);
  const paidBefore = (data: unknown) => {
    const kept = attemptOf(data);
    return isPaid(kept) ? kept.transaction_id : null;
  };
  const before = sessions.find((s) => paidBefore(s.data) === transaction.id);
  // Paid, and let go of since: its order could not be placed, so its money goes back, once. One
  // still open, with no order, is a placing cut off half way (the server stopped): placed now.
  if (before?.status === PaymentSessionStatus.CANCELED) {
    return refundInFull(container, paymob, transaction, logger, "the order could not be placed");
  }
  const attempt = attemptOf(session.data);
  const paid = paidAttempt(
    attempt as NonNullable<typeof attempt>,
    transaction,
    paymob.settings,
    new Date(),
  );
  if (cart.order !== null) {
    const { already } = await recordOnOrder(container, {
      order_id: cart.order.id,
      collection_id: session.payment_collection_id,
      session_id: session.id,
      paid,
    });
    return already ? "already" : "recorded";
  }
  if (Number(cart.total) !== session.amount) {
    return refundInFull(container, paymob, transaction, logger, "the bag changed");
  }
  const hold = holdOf(cart.metadata);
  try {
    await placePaidWorkflow(container).run({
      input: {
        cart_id: cart.id,
        session_id: session.id,
        paid,
        // A notice after the hold ended has no checkout language left: English (research R4).
        locale: hold?.locale ?? "en",
      },
    });
  } catch (error) {
    logger.warn(
      `paymob_place_failed transaction ${String(transaction.id)}: ${(error as Error).message}`,
    );
    const left = (await readHoldCart(container, cart.id)) as HoldCart;
    await endHold(container, left, { cancel: true });
    // Its money goes back: the attempt, marked paid by then, must never complete the bag.
    const own = paymobSessions(left).find((s) => s.id === session.id) as SessionRecord;
    await cancelAttempt(container, own);
    return refundInFull(container, paymob, transaction, logger, "the order could not be placed");
  }
  return "placed";
}

/** Handles a transaction on a payment the team asked for, under its order's lock. */
async function handleRequested(
  container: MedusaContainer,
  paymob: Paymob,
  transaction: PaymobTransaction,
  sessionId: string,
  requestId: string,
): Promise<Handled> {
  const { order } = (await readRequest(container, requestId)) as RequestToPay;
  return underOrderLock(container, order.id, async (): Promise<Handled> => {
    const request = (await readRequest(container, requestId)) as RequestToPay;
    // The attempt's session is on the request's own collection.
    const session = request.payment_collection.payment_sessions.find(
      (s) => s.id === sessionId,
    ) as RequestSession;
    if (outcomeOf(transaction) === "declined") {
      return (await requestAttemptOver(container, session)) ? "ended" : "ignored";
    }
    const paid = paidAttempt(
      attemptOf(session.data) as Attempt,
      transaction,
      paymob.settings,
      new Date(),
    );
    return (await requestPaid(container, request, session.id, paid)) ? "recorded" : "already";
  });
}

/**
 * Handles Paymob's notice, once verified. Its signature leaves two things open: it does not cover the
 * shop's reference, and its fields are joined with nothing between them, so digits can move from the
 * end of the transaction's id to the way's. The customer's browser carries the signature of their own
 * payment back from Paymob, so they could send it here again, changed. A paid notice therefore counts by
 * itself only with a reference and a way the shop knows; for any other, Paymob is asked about its
 * order (signed), and what it answers of the same transaction is handled instead. An honest one gets
 * there too: a payment on an attempt gone since, or by a way switched off since.
 */
export async function handleNotice(container: MedusaContainer, value: unknown): Promise<Handled> {
  const paymob = paymobNow();
  const transaction = transactionOf(value);
  if (paymob === null || transaction === null) return "ignored";
  const { id, amount_cents, currency, integration_id, order } = transaction;
  const sure =
    outcomeOf(transaction) !== "paid" ||
    (paymob.settings.integrations.some((way) => way.id === integration_id) &&
      (await findSession(container, order.merchant_order_id)) !== null);
  if (sure) return handleTransaction(container, transaction);
  const answered = (await paymob.client.inquire(order.id)).find(
    (theirs) =>
      theirs.id === id && theirs.amount_cents === amount_cents && theirs.currency === currency,
  );
  if (answered === undefined) {
    container
      .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
      .warn(`paymob_mismatch transaction ${String(id)}`);
    return "mismatch";
  }
  return handleTransaction(container, answered);
}

/**
 * Handles a transaction Paymob gave: its answer to the shop's own question, or its notice
 * (`handleNotice`). Nothing from the shopper's browser is taken at its word.
 */
export async function handleTransaction(
  container: MedusaContainer,
  value: unknown,
): Promise<Handled> {
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER);
  const paymob = paymobNow();
  const transaction = transactionOf(value);
  if (paymob === null || transaction === null) return "ignored";
  const id = String(transaction.id);
  const outcome = outcomeOf(transaction);
  const session = await findSession(container, transaction.order.merchant_order_id);
  if (outcome === "refund") {
    return session === null ? "ignored" : handleRefund(container, transaction, session);
  }
  if (session === null) {
    if (outcome !== "paid") return "ignored";
    if (transaction.currency !== "EGP" || poundsFromPiasters(transaction.amount_cents) === null) {
      logger.warn(`paymob_mismatch transaction ${id}`);
      return "mismatch";
    }
    return refundInFull(container, paymob, transaction, logger, "no attempt");
  }
  const attempt = attemptOf(session.data);
  if (attempt === null || !matches(transaction, { ...session, attempt })) {
    logger.warn(`paymob_mismatch transaction ${id}`);
    return "mismatch";
  }
  if (outcome === "pending") return "waiting";
  const payee = await payeeOf(container, session.payment_collection_id);
  if (payee.payment_request) {
    return handleRequested(container, paymob, transaction, session.id, payee.payment_request.id);
  }
  // Every other attempt is a bag's. One closed since, as its shopper was erased, can't be placed.
  if (!payee.cart) {
    if (outcome !== "paid") return "ignored";
    return refundInFull(container, paymob, transaction, logger, "its bag is gone");
  }
  const cartId = payee.cart.id;
  return container.resolve(Modules.LOCKING).execute(
    cartId,
    async (): Promise<Handled> => {
      const cart = (await readHoldCart(container, cartId)) as HoldCart;
      if (outcome === "paid")
        return handlePaid(container, paymob, transaction, session, cart, logger);
      // Declined: the hold for this attempt ends; an attempt already let go of changes nothing.
      if (holdOf(cart.metadata)?.session_id !== session.id) return "ignored";
      await endHold(container, cart, { cancel: true });
      return "ended";
    },
    { timeout: BAG_WAIT },
  );
}
