// Paymob confirmed a payment (feature 004, research R4, R5): on a held or unchanged bag the order is
// placed, paid in full, with 003's steps; on a bag already ordered the payment is recorded on that
// order, and money paid beyond what the order costs is flagged for the team (FR-012).
import type { MedusaContainer, PaymentSessionDTO } from "@medusajs/framework/types";
import { Modules, PaymentSessionStatus } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { completeCartWorkflow } from "@medusajs/medusa/core-flows";
import { moneyOf, paymentsOf, readOrderPayments } from "../../lib/order-payments";
import { attemptOf, isPaid, type PaidAttempt } from "../../modules/paymob/attempt";
import { markOrderStep, startProgressStep, stockRecordsStep } from "../place-order";
import { PAYMOB } from "../seed/ensure-region";
import { cancelAttempt, endHold, type HoldCart, readHoldCart } from "./hold";

/** The statuses Medusa completes a bag with (its validate-cart-payments step). */
const PROCESSABLE: string[] = [
  PaymentSessionStatus.PENDING,
  PaymentSessionStatus.REQUIRES_MORE,
  PaymentSessionStatus.AUTHORIZED,
  PaymentSessionStatus.CAPTURED,
  PaymentSessionStatus.PENDING_AUTHORIZATION,
];

/** Emitted when money paid on an order is above what it costs (contracts/emails.md). */
export const OWED_BACK = "casamia.payment.owed_back";

export interface PlacePaidInput {
  cart_id: string;
  session_id: string;
  paid: PaidAttempt;
  locale: "en" | "ar";
}

/**
 * The bag's hold ends (its reservations and code uses go back: placing makes them again), the
 * paid attempt is written on its session, and that session is the only one Medusa can complete the
 * bag with: an older attempt's is canceled, a cash-on-delivery one from an earlier try deleted.
 */
const readyPaidSessionStep = createStep(
  "ready-paid-session",
  async (input: PlacePaidInput, { container }) => {
    const cart = (await readHoldCart(container, input.cart_id)) as HoldCart;
    await endHold(container, cart, { cancel: false });
    const payments = container.resolve(Modules.PAYMENT);
    // The paid session is in the bag's payment collection.
    const sessions = (cart.payment_collection as NonNullable<HoldCart["payment_collection"]>)
      .payment_sessions;
    for (const session of sessions) {
      if (session.id === input.session_id) {
        await payments.updatePaymentSession({
          id: session.id,
          data: { ...input.paid },
          amount: session.amount,
          currency_code: "egp",
          status: PaymentSessionStatus.PENDING,
        });
      } else if (PROCESSABLE.includes(session.status)) {
        if (session.provider_id === PAYMOB) {
          await cancelAttempt(container, session);
        } else {
          await payments.deletePaymentSession(session.id);
        }
      }
    }
    return new StepResponse(null);
  },
);

export const placePaidWorkflow = createWorkflow("place-paid-order", (input: PlacePaidInput) => {
  readyPaidSessionStep(input);
  stockRecordsStep({ cart_id: input.cart_id }).config({ name: "give-paid-pieces-stock-records" });
  const order = completeCartWorkflow.runAsStep({ input: { id: input.cart_id } });
  const placed = markOrderStep(
    transform({ order, input }, ({ order, input }) => ({
      order_id: order.id,
      locale: input.locale,
    })),
  ).config({ name: "mark-paid-order" });
  startProgressStep(transform({ order }, ({ order }) => ({ order_id: order.id }))).config({
    name: "start-paid-order-progress",
  });
  return new WorkflowResponse(placed);
});

/**
 * The money on an order (contracts/money.md), from what Medusa holds of it, and how many of its
 * payments came through Paymob (the team's "Money to refund" says why).
 */
export async function readOrderMoney(container: MedusaContainer, orderId: string) {
  const { order, total } = await readOrderPayments(container, orderId);
  return {
    ...moneyOf(order, total),
    paidOnline: paymentsOf(order).filter((entry) => entry.way === "online").length,
  };
}

/** Counts a captured payment on Medusa's own order page, as its own workflows do. Once. */
async function countOnOrder(
  container: MedusaContainer,
  input: { order_id: string; payment_id: string; amount: number; transaction_id: number },
): Promise<void> {
  const [capture] = (await container
    .resolve(Modules.PAYMENT)
    .listCaptures({ payment_id: input.payment_id }, { select: ["id"] })) as unknown as [
    { id: string },
  ];
  const orders = container.resolve(Modules.ORDER);
  const counted = await orders.listOrderTransactions(
    { order_id: input.order_id, reference: "capture", reference_id: capture.id },
    { select: ["id"] },
  );
  if (counted.length > 0) return;
  // Above what the order costs, the team is told (FR-012), before the payment counts: cut off in
  // between, both are done again, and the team is still told once for each transaction.
  const { owedBack } = await readOrderMoney(container, input.order_id);
  if (owedBack > 0) {
    await container.resolve(Modules.EVENT_BUS).emit({
      name: OWED_BACK,
      data: { id: input.order_id, amount: owedBack, transaction_id: input.transaction_id },
    });
  }
  await orders.addOrderTransactions({
    order_id: input.order_id,
    amount: input.amount,
    currency_code: "egp",
    reference: "capture",
    reference_id: capture.id,
  });
}

/**
 * A payment on a bag already ordered (research R4), one the team asked for (D31), or a second
 * payment on the same attempt (two tabs, FR-006): recorded on the order, captured in full. The
 * attempt's own session takes it if it holds no payment yet, else a new session of the same attempt
 * does. Called again for a payment Paymob already gave, it does only what is missing (`already`: the
 * payment was there), so one cut off half way is finished.
 */
export async function recordOnOrder(
  container: MedusaContainer,
  input: { order_id: string; collection_id: string; session_id: string; paid: PaidAttempt },
): Promise<{ paymentId: string; already: boolean }> {
  const payments = container.resolve(Modules.PAYMENT);
  const { payment_sessions } = await payments.retrievePaymentCollection(input.collection_id, {
    relations: ["payment_sessions", "payment_sessions.payment"],
  });
  const sessions = payment_sessions as PaymentSessionDTO[];
  const own = sessions.find((session) => session.id === input.session_id) as PaymentSessionDTO;
  const { transaction_id } = input.paid;
  const known = sessions.find((session) => {
    const attempt = attemptOf(session.data);
    return isPaid(attempt) && attempt.transaction_id === transaction_id;
  });
  const amount = Number(own.amount);
  const count = (payment_id: string) =>
    countOnOrder(container, { order_id: input.order_id, payment_id, amount, transaction_id });
  if (known?.payment) {
    await count(known.payment.id);
    return { paymentId: known.payment.id, already: true };
  }
  let sessionId = (known ?? own).id;
  if (known === undefined && own.payment) {
    const made = await payments.createPaymentSession(input.collection_id, {
      provider_id: PAYMOB,
      currency_code: "egp",
      amount,
      data: { ...input.paid },
    });
    sessionId = made.id;
  } else {
    await payments.updatePaymentSession({
      id: sessionId,
      data: { ...input.paid },
      amount,
      currency_code: "egp",
      status: PaymentSessionStatus.PENDING,
    });
  }
  // Paid at Paymob, so authorizing it (the provider's `authorizePayment`) always makes a payment,
  // captured at once.
  const payment = (await payments.authorizePaymentSession(sessionId, {})) as { id: string };
  await count(payment.id);
  return { paymentId: payment.id, already: false };
}
