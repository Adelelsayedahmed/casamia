// An attempt to pay through Paymob, as its Medusa payment session and payment keep it
// (data-model.md D29). Only these fields are ever kept: nothing else about the card or wallet, and
// none of the shopper's details (FR-003).
import { PAYMOB_METHODS, type PaymobMethod } from "./settings";

export interface Attempt {
  intention_id: string;
  /** Paymob's order id for the attempt: its notices are matched by it (Paymob signs it). */
  intention_order_id: number;
  /** Opens Paymob's page for this attempt only ("Return to payment"). */
  client_secret: string;
  /** When the attempt ends, as an ISO date. */
  expires_at: string;
}

export interface PaidAttempt extends Attempt {
  transaction_id: number;
  method: PaymobMethod;
  /** The card's last four digits, or empty for another way. */
  card_last4: string;
  paid_at: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown): value is string => typeof value === "string" && value !== "";
const whole = (value: unknown): value is number => Number.isSafeInteger(value);

/** The attempt kept in a session's or payment's `data`, or null when it holds none. */
export function attemptOf(data: unknown): Attempt | PaidAttempt | null {
  if (!isRecord(data)) return null;
  const { intention_id, intention_order_id, client_secret, expires_at } = data;
  if (
    !text(intention_id) ||
    !whole(intention_order_id) ||
    !text(client_secret) ||
    !text(expires_at)
  ) {
    return null;
  }
  const attempt: Attempt = { intention_id, intention_order_id, client_secret, expires_at };
  const { transaction_id, method, card_last4, paid_at } = data;
  if (
    !whole(transaction_id) ||
    typeof method !== "string" ||
    !(PAYMOB_METHODS as readonly string[]).includes(method) ||
    typeof card_last4 !== "string" ||
    !text(paid_at)
  ) {
    return attempt;
  }
  return { ...attempt, transaction_id, method: method as PaymobMethod, card_last4, paid_at };
}

/** Whether Paymob's transaction for the attempt is on it: the attempt was paid. */
export const isPaid = (attempt: Attempt | PaidAttempt | null): attempt is PaidAttempt =>
  attempt !== null && "transaction_id" in attempt;
