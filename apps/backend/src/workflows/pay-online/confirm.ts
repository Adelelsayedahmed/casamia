// Paymob confirmed a payment (feature 004, research R4, R5): on a held or unchanged bag the order is
// placed, paid in full, with 003's steps; on a bag already ordered the payment is recorded on that
// order, and money paid beyond what the order costs is flagged for the team (FR-012).
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { completeCartWorkflow } from "@medusajs/medusa/core-flows";
import { keptOf, orderMoney } from "../../lib/order-money";
import type { PaidAttempt } from "../../modules/paymob/attempt";
import { markOrderStep, stockRecordsStep } from "../place-order";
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
  return new WorkflowResponse(placed);
});

interface OrderMoneyRecord {
  total: unknown;
  status: string;
  metadata: Record<string, unknown> | null;
  payment_collections: {
    payments: { provider_id: string; captures: { amount: unknown }[] }[];
  }[];
}

/**
 * The money on an order (contracts/money.md), from what Medusa holds of it, and how many of its
 * payments came through Paymob (the team's "Money to refund" says why).
 */
export async function readOrderMoney(container: MedusaContainer, orderId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: [
      "total",
      "status",
      "metadata",
      "payment_collections.payments.provider_id",
      "payment_collections.payments.captures.amount",
    ],
    filters: { id: orderId },
  });
  const order = (data as unknown as OrderMoneyRecord[])[0] as OrderMoneyRecord;
  const payments = order.payment_collections.flatMap((collection) => collection.payments);
  return {
    ...orderMoney({
      total: Number(order.total),
      cancelled: order.status === "canceled",
      kept: keptOf(order.metadata),
      captures: payments
        .flatMap((payment) => payment.captures)
        .map((capture) => Number(capture.amount)),
      removed: [],
      refunds: [],
    }),
    paidOnline: payments.filter((p) => p.provider_id === PAYMOB && p.captures.length > 0).length,
  };
}

/**
 * A payment on a bag already ordered (research R4), or a second payment on the same attempt
 * (two tabs, FR-006): recorded on the order, captured in full. The attempt's own session takes it
 * if it holds no payment yet, else a new session of the same attempt does. Above what the order
 * costs, the team is told (FR-012).
 */
export async function recordOnOrder(
  container: MedusaContainer,
  input: {
    order_id: string;
    collection_id: string;
    session: { id: string; amount: number; hasPayment: boolean };
    paid: PaidAttempt;
  },
): Promise<void> {
  const payments = container.resolve(Modules.PAYMENT);
  let sessionId = input.session.id;
  if (input.session.hasPayment) {
    const made = await payments.createPaymentSession(input.collection_id, {
      provider_id: PAYMOB,
      currency_code: "egp",
      amount: input.session.amount,
      data: { ...input.paid },
    });
    sessionId = made.id;
  } else {
    await payments.updatePaymentSession({
      id: sessionId,
      data: { ...input.paid },
      amount: input.session.amount,
      currency_code: "egp",
      status: PaymentSessionStatus.PENDING,
    });
  }
  await payments.authorizePaymentSession(sessionId, {});
  const money = await readOrderMoney(container, input.order_id);
  if (money.owedBack > 0) {
    await container.resolve(Modules.EVENT_BUS).emit({
      name: OWED_BACK,
      data: {
        id: input.order_id,
        amount: money.owedBack,
        transaction_id: input.paid.transaction_id,
      },
    });
  }
}
