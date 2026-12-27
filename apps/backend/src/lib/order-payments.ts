// The payments on an order and the money they make (feature 004, FR-013 to FR-016, FR-024,
// data-model.md D29, D30, D35; contracts/store-api.md `OrderPayment`): paid online through Paymob,
// or taken by hand and recorded by the team, a removed one kept and marked. The order's page, the
// panel, the emails and the workflows all read them here. Without the shop's texts or phone
// formatting, as Medusa loads every workflow before those are built. Money code: 100% coverage
// (constitution V).
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { attemptOf, isPaid as isPaidAttempt } from "../modules/paymob/attempt";
import type { PaymobMethod } from "../modules/paymob/settings";
import { CASH_ON_DELIVERY, PAYMOB } from "../workflows/seed/ensure-region";
import { keptOf, type OrderMoney, orderMoney, type RefundRow } from "./order-money";

/** The ways the team records a payment taken by hand (data-model.md D30, FR-013). */
export const RECORDED_WAYS = [
  "cash_showroom",
  "card_machine",
  "cash_on_delivery",
  "bank_transfer",
] as const;

export type RecordedWay = (typeof RECORDED_WAYS)[number];

/** How a payment came in: through Paymob, or one of the ways the team records. */
export type PaymentWay = "online" | RecordedWay;

/** One payment on an order (feature 004, contracts/store-api.md `OrderPayment`), oldest first. */
export interface OrderPaymentLine {
  way: PaymentWay;
  /** How Paymob took it, for a payment made online; null otherwise. */
  online: { method: PaymobMethod; cardLast4: string | null } | null;
  amount: number;
  /** When it was paid: a moment (ISO) online, the day the team gave (YYYY-MM-DD) otherwise. */
  paidOn: string;
  /** Removed by the team as a mistake: shown struck through, it adds nothing. */
  removed: boolean;
}

/** The order's payment (feature 004): how it was ordered, its payments and the money. */
export interface OrderPayment {
  method: "cash_on_delivery" | "online";
  payments: OrderPaymentLine[];
  /** What was paid in all; `refunded` is what went back of it (contracts/money.md). */
  paid: number;
  /** The refunds sent. */
  refunded: number;
  stillToPay: number;
  /** What a cancelled order keeps (D35); null when nothing was said. */
  kept: number | null;
}

/** A payment the team recorded, as its payment collection keeps it (data-model.md D30). */
export interface Recorded {
  way: RecordedWay;
  /** The day it was paid, YYYY-MM-DD, Egypt time. */
  paid_on: string;
  note: string | null;
  /** The request it paid, when the team recorded it on one (D31). */
  request_id?: string;
}

/** Medusa's own refund: a payment removed as a mistake, or what stands for a refund sent (D35). */
export interface RefundRecord {
  id: string;
  amount: number;
  created_by: string | null;
  created_at: string;
  metadata: Record<string, unknown> | null;
}

export interface PaymentRecord {
  id: string;
  provider_id: string;
  data: Record<string, unknown> | null;
  created_at: string;
  captured_at: string | null;
  canceled_at: string | null;
  /** `created_by`: the team member who captured it, for a payment recorded by hand. */
  captures: { amount: number; created_by: string | null }[];
  refunds: RefundRecord[];
}

export interface CollectionRecord {
  id: string;
  /** `recorded` for a payment the team recorded (D30). */
  metadata: Record<string, unknown> | null;
  payments: PaymentRecord[];
}

/** A refund the team made (data-model.md D32 `order_refund`), as the order's records hold it. */
export interface OrderRefundRecord extends RefundRow {
  id: string;
  way: "paymob" | "bank_transfer";
  failure: string | null;
  sent_at: string | null;
  /** The Paymob payment it goes back on; null for a bank transfer. */
  payment_id: string | null;
  /** Paymob's own number for it, once Paymob gave one. */
  paymob_refund_id: string | null;
  created_by: string;
  sent_by: string | null;
  /** The return it pays back (feature 005, D42); null for any other. */
  return_id: string | null;
  created_at: string;
  /** When its status last changed. */
  updated_at: string;
}

/** What the money on an order needs of it: an order's record, or a part of one. */
export interface PaidOrder {
  /** Medusa's status: "canceled" once cancelled; deliveries are its fulfillments. */
  status: string;
  metadata: Record<string, unknown> | null;
  payment_collections: CollectionRecord[];
  /** The refunds the team made on it; empty when none. */
  order_refunds: OrderRefundRecord[];
  /** Its returns (feature 005, D42): a settled one has its amount. */
  return_requests: { amount: number | null }[];
}

/** An order with the payments asked for on it, each paid in a collection of its own (D31). */
export interface OrderedOrder extends PaidOrder {
  payment_requests: { payment_collection: { id: string } }[];
}

/** The payment fields of an order, for Medusa's query. */
export const PAYMENT_FIELDS = [
  "status",
  "metadata",
  "payment_collections.id",
  "payment_collections.metadata",
  "payment_collections.payments.id",
  "payment_collections.payments.captured_at",
  "payment_collections.payments.canceled_at",
  "payment_collections.payments.provider_id",
  "payment_collections.payments.data",
  "payment_collections.payments.created_at",
  "payment_collections.payments.captures.amount",
  "payment_collections.payments.captures.created_by",
  "payment_collections.payments.refunds.id",
  "payment_collections.payments.refunds.amount",
  "payment_collections.payments.refunds.created_by",
  "payment_collections.payments.refunds.created_at",
  "payment_collections.payments.refunds.metadata",
  "order_refunds.id",
  "order_refunds.amount",
  "order_refunds.way",
  "order_refunds.reason",
  "order_refunds.status",
  "order_refunds.failure",
  "order_refunds.sent_at",
  "order_refunds.payment_id",
  "order_refunds.paymob_refund_id",
  "order_refunds.created_by",
  "order_refunds.sent_by",
  "order_refunds.created_at",
  "order_refunds.updated_at",
  "order_refunds.return_id",
  "return_requests.amount",
];

/** An order's payments and total, for a change to its money. */
export async function readOrderPayments(
  container: MedusaContainer,
  orderId: string,
): Promise<{ order: PaidOrder; total: number }> {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "order", fields: ["total", ...PAYMENT_FIELDS], filters: { id: orderId } });
  // The caller has checked the order; Medusa's amounts are big numbers, numbers as JSON.
  const [order] = JSON.parse(JSON.stringify(data)) as [PaidOrder & { total: number }];
  return { order, total: order.total };
}

/** The payment a team member recorded, from its collection's metadata (D30); null otherwise. */
export function recordedOf(metadata: Record<string, unknown> | null): Recorded | null {
  const recorded = metadata?.recorded as Partial<Recorded> | undefined;
  if (recorded === undefined || !RECORDED_WAYS.includes(recorded.way as RecordedWay)) return null;
  return {
    way: recorded.way as RecordedWay,
    paid_on: recorded.paid_on as string,
    note: recorded.note ?? null,
    ...(recorded.request_id === undefined ? {} : { request_id: recorded.request_id }),
  };
}

/** A payment that came in on the order, with what the team's panel shows of it. */
export interface PaymentEntry {
  /** Its payment collection: what the team removes it by. */
  collectionId: string;
  paymentId: string;
  way: PaymentWay;
  /** How Paymob took it, with Paymob's reference (its transaction); null otherwise. */
  online: { method: PaymobMethod; cardLast4: string | null; reference: number } | null;
  amount: number;
  paidOn: string;
  note: string | null;
  /** The team member who recorded it (their user id); null for one paid online. */
  recordedBy: string | null;
  /** The request the team recorded it on, if any (D31). */
  requestId?: string;
  /** Removed as a mistake (D35 `Refund.metadata.removed`): by whom (user id) and when. */
  removed: { by: string | null; at: string; amount: number } | null;
}

const removalOf = (payment: PaymentRecord): RefundRecord | undefined =>
  payment.refunds.find((refund) => refund.metadata?.removed === true);

const byCreation = (a: PaymentRecord, b: PaymentRecord) =>
  new Date(a.created_at).getTime() - new Date(b.created_at).getTime();

/**
 * Every payment that came in on the order, oldest first: paid online, recorded by the team, or
 * 003's cash on delivery captured in Medusa. The cash still to collect on delivery is not one.
 */
export function paymentsOf(order: PaidOrder): PaymentEntry[] {
  return order.payment_collections
    .flatMap((collection) => collection.payments.map((payment) => ({ collection, payment })))
    .sort((a, b) => byCreation(a.payment, b.payment))
    .flatMap(({ collection, payment }): PaymentEntry[] => {
      const amount = payment.captures.reduce((sum, capture) => sum + capture.amount, 0);
      if (payment.captured_at === null || amount === 0) return [];
      const removal = removalOf(payment);
      const entry = {
        collectionId: collection.id,
        paymentId: payment.id,
        amount,
        removed:
          removal === undefined
            ? null
            : {
                by: removal.created_by,
                at: new Date(removal.created_at).toISOString(),
                amount: removal.amount,
              },
      };
      const attempt = payment.provider_id === PAYMOB ? attemptOf(payment.data) : null;
      if (isPaidAttempt(attempt)) {
        return [
          {
            ...entry,
            way: "online",
            online: {
              method: attempt.method,
              cardLast4: attempt.card_last4 === "" ? null : attempt.card_last4,
              reference: attempt.transaction_id,
            },
            paidOn: new Date(attempt.paid_at).toISOString(),
            note: null,
            recordedBy: null,
          },
        ];
      }
      const recorded = recordedOf(collection.metadata);
      const recordedBy = payment.captures[0]?.created_by ?? null;
      return [
        recorded === null
          ? {
              // 003's cash on delivery, captured with Medusa's own button before feature 004.
              ...entry,
              way: "cash_on_delivery",
              online: null,
              paidOn: new Date(payment.captured_at).toISOString(),
              note: null,
              recordedBy,
            }
          : {
              ...entry,
              way: recorded.way,
              online: null,
              paidOn: recorded.paid_on,
              note: recorded.note,
              recordedBy,
              ...(recorded.request_id === undefined ? {} : { requestId: recorded.request_id }),
            },
      ];
    });
}

/** The money on the order (contracts/money.md): a removed payment adds nothing. */
export function moneyOf(order: PaidOrder, total: number): OrderMoney {
  const entries = paymentsOf(order);
  return orderMoney({
    total,
    cancelled: order.status === "canceled",
    kept: keptOf(order.metadata),
    captures: entries.map((entry) => entry.amount),
    removed: entries.flatMap((entry) => (entry.removed === null ? [] : [entry.removed.amount])),
    refunds: order.order_refunds,
    returned: order.return_requests.flatMap(({ amount }) => (amount === null ? [] : [amount])),
  });
}

/**
 * 003's cash-on-delivery authorizations: what Medusa still waits to capture. Once the order is paid
 * in full another way, they are cancelled, so nothing is left to capture (research R8).
 */
export const cashToCollect = (order: PaidOrder): string[] =>
  order.payment_collections
    .filter((collection) => recordedOf(collection.metadata) === null)
    .flatMap((collection) => collection.payments)
    .filter(
      (payment) =>
        payment.provider_id === CASH_ON_DELIVERY &&
        payment.captured_at === null &&
        payment.canceled_at === null,
    )
    .map((payment) => payment.id);

/**
 * How the order was ordered: online when its first payment came through Paymob. One the team asked for
 * later says nothing of it: an order they made by hand starts with no payment at all.
 */
export function methodOf(order: OrderedOrder): OrderPayment["method"] {
  const askedFor = new Set(order.payment_requests.map((asked) => asked.payment_collection.id));
  const [first] = order.payment_collections
    .filter(({ id }) => !askedFor.has(id))
    .flatMap((collection) => collection.payments)
    .sort(byCreation);
  return first?.provider_id === PAYMOB ? "online" : "cash_on_delivery";
}

/**
 * The order's payment (feature 004, contracts/store-api.md `OrderPayment`): ordered online when its
 * first payment came through Paymob; every payment, oldest first, a removed one marked; and the
 * money from contracts/money.md.
 */
export function orderPayment(order: OrderedOrder, total: number): OrderPayment {
  const money = moneyOf(order, total);
  return {
    method: methodOf(order),
    payments: paymentsOf(order).map((entry) => ({
      way: entry.way,
      online:
        entry.online === null
          ? null
          : { method: entry.online.method, cardLast4: entry.online.cardLast4 },
      amount: entry.amount,
      paidOn: entry.paidOn,
      removed: entry.removed !== null,
    })),
    paid: money.paid,
    refunded: money.refunded,
    stillToPay: money.stillToPay,
    kept: keptOf(order.metadata),
  };
}
