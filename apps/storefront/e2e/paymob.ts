// T005: the Paymob stand-in (tools/paymob-stand-in, research R13) for the browser tests: locally
// docker-compose.dev.yml's, in CI the one the e2e job starts. PAYMOB_STAND_IN_URL is its address
// (http://localhost:8030 by default). The tests pay, decline and close on its page in the browser;
// this driver sends notices again, late or forged, changes how it behaves, and reads its refunds.
import { type APIRequestContext, expect } from "@playwright/test";

export interface Transaction {
  id: number;
  success: boolean;
  pending: boolean;
  amount_cents: number;
  has_parent_transaction: boolean;
  parent_transaction: number | null;
  order: { id: number; merchant_order_id: string };
  source_data: { pan: string; sub_type: string; type: string };
}

export interface Intention {
  id: string;
  intention_order_id: number;
  client_secret: string;
  amount: number;
  items: { name: string; amount: number; quantity: number }[];
  special_reference: string;
  transactions: Transaction[];
}

export type Tamper = "hmac" | "no_hmac" | "amount" | "order" | "currency" | "pounds";

export interface Settings {
  outage?: boolean;
  deliverNotices?: boolean;
  refunds?: "succeed" | "refuse" | "late" | "wait";
  refuseMessage?: string;
  refundDelayMs?: number;
}

export interface RefundCall {
  transaction_id: number;
  amount_cents: number;
  result: "succeeded" | "refused" | "waiting";
}

export function standInUrl(): string {
  return (process.env.PAYMOB_STAND_IN_URL ?? "http://localhost:8030").replace(/\/$/, "");
}

async function call<T>(
  api: APIRequestContext,
  method: "GET" | "POST",
  path: string,
  data?: unknown,
) {
  const answer =
    method === "GET"
      ? await api.get(`${standInUrl()}${path}`)
      : await api.post(`${standInUrl()}${path}`, { data });
  expect(answer.ok(), `the stand-in answered ${String(answer.status())} to ${path}`).toBe(true);
  return (await answer.json()) as T;
}

/** The attempt the stand-in's page at `pageUrl` (or a browser now on it) belongs to. */
export async function intentionOf(api: APIRequestContext, pageUrl: string): Promise<Intention> {
  const secret = new URL(pageUrl).searchParams.get("clientSecret") ?? "";
  const [found] = await call<Intention[]>(api, "GET", `/__test/intentions?client_secret=${secret}`);
  if (found === undefined) throw new Error(`No attempt for ${pageUrl}`);
  return found;
}

/** Change how the stand-in behaves; `restoreStandIn` puts it back. */
export async function setStandIn(api: APIRequestContext, change: Settings): Promise<void> {
  await call(api, "POST", "/__test/settings", change);
}

export async function restoreStandIn(api: APIRequestContext): Promise<void> {
  await setStandIn(api, {
    outage: false,
    deliverNotices: true,
    refunds: "succeed",
    refuseMessage: "Refund declined by the bank",
    refundDelayMs: 0,
  });
}

/**
 * Send a transaction's notice to the backend again, as Paymob might: at once, late, or changed.
 * Answers the stand-in's delivery status (null while late).
 */
export async function sendAgain(
  api: APIRequestContext,
  transactionId: number,
  { tamper, delayMs }: { tamper?: Tamper; delayMs?: number } = {},
): Promise<number | null> {
  const answer = await call<{ delivered: number | null }>(api, "POST", "/__test/notice", {
    transaction_id: transactionId,
    tamper,
    delay_ms: delayMs,
  });
  return answer.delivered;
}

/** A new paid, declined or pending notice for an attempt, sent to the backend. */
export async function sendNew(
  api: APIRequestContext,
  intentionId: string,
  outcome: "paid" | "declined" | "pending",
  { tamper }: { tamper?: Tamper } = {},
): Promise<Transaction> {
  const answer = await call<{ transaction: Transaction }>(api, "POST", "/__test/notice", {
    intention_id: intentionId,
    outcome,
    tamper,
  });
  return answer.transaction;
}

/** The bank made the refund Paymob was still working on (`refunds: "wait"`): its notice is sent. */
export async function confirmRefund(api: APIRequestContext, transactionId: number): Promise<void> {
  await call(api, "POST", "/__test/refund-outcome", {
    transaction_id: transactionId,
    outcome: "succeeded",
  });
  expect(await sendAgain(api, transactionId)).toBe(200);
}

/** The refunds the backend asked the stand-in for. */
export async function refundsOf(api: APIRequestContext): Promise<RefundCall[]> {
  return call<RefundCall[]>(api, "GET", "/__test/refunds");
}
