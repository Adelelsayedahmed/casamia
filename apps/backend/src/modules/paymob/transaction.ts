// A Paymob transaction coming in, from a verified notice or from Paymob's answer to the shop's own
// question (contracts/paymob.md "The notice coming in", steps 2 and 3; constitution II, 2.1.0):
// read, matched against the attempt it names, and what it means. Pure; money code (100%).
import { poundsFromPiasters } from "../../lib/order-money";
import type { Attempt, PaidAttempt } from "./attempt";
import type { PaymobTransaction } from "./client";
import { methodFor, type PaymobSettings } from "./settings";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const whole = (value: unknown): value is number => Number.isSafeInteger(value);
const flag = (value: unknown): value is boolean => typeof value === "boolean";
const textOrNull = (value: unknown) => value === null || typeof value === "string";

/** The transaction's fields Casamia reads, or null when they aren't all there as Paymob sends them. */
export function transactionOf(value: unknown): PaymobTransaction | null {
  if (!isRecord(value)) return null;
  const { order, source_data: source } = value;
  if (
    !whole(value.id) ||
    !flag(value.success) ||
    !flag(value.pending) ||
    !whole(value.amount_cents) ||
    typeof value.currency !== "string" ||
    !whole(value.integration_id) ||
    !flag(value.has_parent_transaction) ||
    !flag(value.is_refunded) ||
    !isRecord(order) ||
    !whole(order.id) ||
    typeof order.merchant_order_id !== "string" ||
    !isRecord(source) ||
    !textOrNull(source.pan) ||
    !textOrNull(source.sub_type) ||
    !textOrNull(source.type)
  ) {
    return null;
  }
  return value as unknown as PaymobTransaction;
}

/** What a transaction says happened (contracts/paymob.md "Handle once"). */
export type Outcome = "paid" | "declined" | "pending" | "refund";

export function outcomeOf(transaction: PaymobTransaction): Outcome {
  if (transaction.has_parent_transaction || transaction.is_refunded) return "refund";
  if (transaction.pending) return "pending";
  return transaction.success ? "paid" : "declined";
}

/**
 * Whether the transaction is for this attempt, for its amount in Egyptian pounds: its reference is
 * the session, Paymob's order is the attempt's, and its amount is the session's in piasters (an
 * amount in pounds sent as piasters is refused, money example 20).
 */
export function matches(
  transaction: PaymobTransaction,
  session: { id: string; amount: number; attempt: Attempt },
): boolean {
  return (
    transaction.order.merchant_order_id === session.id &&
    transaction.order.id === session.attempt.intention_order_id &&
    transaction.currency === "EGP" &&
    poundsFromPiasters(transaction.amount_cents) === session.amount
  );
}

/** A refund as Paymob tells of it: on which transaction, how much, and whether it went through. */
export interface RefundOutcome {
  refundId: number;
  /** The paid transaction it was made on. */
  parentId: number;
  /** Whole pounds. */
  amount: number;
  outcome: "succeeded" | "pending" | "failed";
  /** Paymob's reason, when it failed. */
  failure: string;
}

/** The refund a transaction tells of, or null when it is not one made on this Paymob order. */
export function refundOutcome(
  transaction: PaymobTransaction,
  intentionOrderId: number,
): RefundOutcome | null {
  const { parent_transaction: parent, data } = transaction;
  const amount = poundsFromPiasters(transaction.amount_cents);
  if (
    !transaction.has_parent_transaction ||
    !whole(parent) ||
    amount === null ||
    transaction.currency !== "EGP" ||
    transaction.order.id !== intentionOrderId
  ) {
    return null;
  }
  const message = isRecord(data) && typeof data.message === "string" ? data.message : null;
  return {
    refundId: transaction.id,
    parentId: parent,
    amount,
    outcome: transaction.pending ? "pending" : transaction.success ? "succeeded" : "failed",
    failure: message ?? "Paymob refused the refund",
  };
}

/** The refunds of an attempt in Paymob's answer about it, oldest first; anything else is left out. */
export function refundsIn(answer: unknown[], intentionOrderId: number): RefundOutcome[] {
  return answer.flatMap((value) => {
    const transaction = transactionOf(value);
    const refund = transaction === null ? null : refundOutcome(transaction, intentionOrderId);
    return refund === null ? [] : [refund];
  });
}

/** Whether Paymob's answer shows money of this payment gone back, whichever refund it was. */
export const showsRefunded = (answer: unknown[], transactionId: number): boolean =>
  answer.some((value) => {
    const transaction = transactionOf(value);
    return transaction?.id === transactionId && transaction.is_refunded;
  });

/** The card's last four digits, from Paymob's masked number; empty when there are none. */
export function lastFour(pan: string | null): string {
  const digits = (pan ?? "").replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : "";
}

/** The attempt with its paid transaction written on it (data-model.md D29). */
export function paidAttempt(
  attempt: Attempt,
  transaction: PaymobTransaction,
  settings: PaymobSettings,
  paidAt: Date,
): PaidAttempt {
  const method = methodFor(settings, transaction.integration_id);
  return {
    intention_id: attempt.intention_id,
    intention_order_id: attempt.intention_order_id,
    client_secret: attempt.client_secret,
    expires_at: attempt.expires_at,
    transaction_id: transaction.id,
    method,
    card_last4: method === "card" ? lastFour(transaction.source_data.pan) : "",
    paid_at: paidAt.toISOString(),
  };
}
