// T005: the Paymob stand-in (tools/paymob-stand-in, research R13) for the backend's tests. A test
// file that pays online calls `usePaymob()`: the stand-in starts as its own process on the port
// .env.test gives PAYMOB_BASE_URL, and stops after the file. Its notices reach the app under test
// through the test's own client, so the driver does not need to know the app's port.
import { type ChildProcess, spawn } from "node:child_process";
import { resolve } from "node:path";
import { afterAll, beforeAll } from "@jest/globals";
import type { HttpClient, HttpResponse } from "./helpers";

const MAIN = resolve(__dirname, "../../../tools/paymob-stand-in/src/main.mjs");

/** A Paymob transaction, as its notices and its inquiry carry it (contracts/paymob.md). */
export interface Transaction {
  id: number;
  success: boolean;
  pending: boolean;
  amount_cents: number;
  currency: string;
  integration_id: number;
  is_refunded: boolean;
  has_parent_transaction: boolean;
  parent_transaction: number | null;
  order: { id: number; merchant_order_id: string };
  source_data: { pan: string; sub_type: string; type: string };
}

export interface Notice {
  type: "TRANSACTION";
  obj: Transaction;
}

/** An attempt (intention) as the stand-in keeps it. */
export interface Intention {
  id: string;
  intention_order_id: number;
  client_secret: string;
  amount: number;
  currency: string;
  payment_methods: number[];
  items: { name: string; amount: number; quantity: number }[];
  billing_data: Record<string, string>;
  special_reference: string;
  notification_url: string;
  redirection_url: string;
  expiration: number;
  transactions: Transaction[];
}

export type Tamper = "hmac" | "no_hmac" | "amount" | "order" | "currency" | "pounds";

export interface Settings {
  outage?: boolean;
  deliverNotices?: boolean;
  /** "wait": Paymob is still working on it until `refundOutcome`. */
  refunds?: "succeed" | "refuse" | "late" | "wait";
  refuseMessage?: string;
  refundDelayMs?: number;
  /** The inquiry answers a changed amount, order or currency (nothing must be placed). */
  inquiryTamper?: "none" | "amount" | "order" | "currency";
  /** false: the inquiry leaves refunds out and only marks their payment `is_refunded`. */
  inquiryRefunds?: boolean;
}

export interface RefundCall {
  transaction_id: number;
  amount_cents: number;
  result: "succeeded" | "refused" | "waiting";
}

/** A notice ready to send, with the HMAC to send it with (null: none). */
export interface Prepared {
  transaction: Transaction;
  notice: Notice;
  hmac: string | null;
}

export interface PaymobDriver {
  url: string;
  /** Stop the stand-in, as when Paymob can't be reached, and start it again. */
  stop(): Promise<void>;
  start(): Promise<void>;
  settings(change: Settings): Promise<void>;
  /** The attempt behind a `paymobUrl` (its client secret), or behind a payment session id. */
  intention(paymobUrlOrSession: string): Promise<Intention>;
  /** A new paid, declined or pending notice for an attempt, not sent. */
  notice(
    paymobUrlOrSession: string,
    outcome: "paid" | "declined" | "pending",
    tamper?: Tamper,
  ): Promise<Prepared>;
  /** A known transaction's notice again, not sent. */
  again(transactionId: number, tamper?: Tamper): Promise<Prepared>;
  /** Send a notice to the app's `/hooks/paymob`, as Paymob would. */
  send(api: HttpClient, prepared: Prepared): Promise<HttpResponse<unknown>>;
  /** Pay (or decline) an attempt and send its notice: what Paymob does when the shopper presses Pay. */
  pay(api: HttpClient, paymobUrlOrSession: string, tamper?: Tamper): Promise<Prepared>;
  decline(api: HttpClient, paymobUrlOrSession: string): Promise<Prepared>;
  /** Pay with another method (its number in .env.test) on the payment page, and send its notice. */
  payWith(api: HttpClient, paymobUrl: string, method: number): Promise<Prepared>;
  /** The refunds the backend asked for. */
  refunds(): Promise<RefundCall[]>;
  /** A refund made at Paymob by nobody here: its number. */
  refundDirectly(transactionId: number, amount: number): Promise<number>;
  /** What became of a refund Paymob was still working on: its notice, not sent. */
  refundOutcome(refundId: number, outcome: "succeeded" | "failed"): Promise<Prepared>;
}

function portOf(base: string | undefined): string {
  const url = new URL(base ?? "");
  if (url.hostname !== "localhost" || url.port === "") {
    throw new Error(
      `PAYMOB_BASE_URL must be http://localhost:<port> in .env.test (got "${base ?? ""}")`,
    );
  }
  return url.port;
}

/**
 * Start the stand-in as its own process on `port` (0: any free port) and give its address, once
 * it says it is listening, and a way to stop it.
 */
export async function spawnStandIn(
  port: string,
  hmacSecret = process.env.PAYMOB_HMAC_SECRET,
): Promise<{ url: string; child: ChildProcess }> {
  const started = spawn(process.execPath, [MAIN], {
    env: { PATH: process.env.PATH, PORT: port, PAYMOB_HMAC_SECRET: hmacSecret },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const url = await new Promise<string>((done, fail) => {
    let output = "";
    started.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString();
      const found = /Paymob stand-in on (http:\/\/\S+)/.exec(output);
      if (found?.[1] !== undefined) done(found[1]);
    });
    started.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
    started.once("exit", (code) => {
      fail(new Error(`The Paymob stand-in stopped (${String(code)}):\n${output}`));
    });
  });
  return { url, child: started };
}

/** Stop a stand-in started with `spawnStandIn`, if it still runs. */
export async function stopStandIn(child: ChildProcess | null): Promise<void> {
  if (child === null || child.exitCode !== null) return;
  await new Promise<void>((done) => {
    child.once("exit", () => {
      done();
    });
    child.kill();
  });
}

/** Start the stand-in for this test file and stop it after. */
export function usePaymob(): PaymobDriver {
  const base = process.env.PAYMOB_BASE_URL;
  const port = portOf(base);
  const url = `http://localhost:${port}`;
  let child: ChildProcess | null = null;

  async function start(): Promise<void> {
    child = (await spawnStandIn(port)).child;
  }

  async function stop(): Promise<void> {
    const running = child;
    child = null;
    await stopStandIn(running);
  }

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${url}${path}`, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok)
      throw new Error(
        `The stand-in answered ${String(res.status)} to ${path}: ${await res.text()}`,
      );
    return (await res.json()) as T;
  }

  async function intention(paymobUrlOrSession: string): Promise<Intention> {
    const query = paymobUrlOrSession.startsWith("http")
      ? `client_secret=${new URL(paymobUrlOrSession).searchParams.get("clientSecret") ?? ""}`
      : `special_reference=${paymobUrlOrSession}`;
    const [found] = await call<Intention[]>("GET", `/__test/intentions?${query}`);
    if (found === undefined) throw new Error(`No attempt for ${paymobUrlOrSession}`);
    return found;
  }

  const driver: PaymobDriver = {
    url,
    stop,
    start,
    settings: async (change) => {
      await call("POST", "/__test/settings", change);
    },
    intention,
    notice: async (paymobUrlOrSession, outcome, tamper) => {
      const { id } = await intention(paymobUrlOrSession);
      return call<Prepared>("POST", "/__test/notice", {
        intention_id: id,
        outcome,
        tamper,
        deliver: false,
      });
    },
    again: (transactionId, tamper) =>
      call<Prepared>("POST", "/__test/notice", {
        transaction_id: transactionId,
        tamper,
        deliver: false,
      }),
    send: (api, { notice, hmac }) =>
      api.post("/hooks/paymob" + (hmac === null ? "" : `?hmac=${hmac}`), notice),
    pay: async (api, paymobUrlOrSession, tamper) => {
      const prepared = await driver.notice(paymobUrlOrSession, "paid", tamper);
      await driver.send(api, prepared);
      return prepared;
    },
    decline: async (api, paymobUrlOrSession) => {
      const prepared = await driver.notice(paymobUrlOrSession, "declined");
      await driver.send(api, prepared);
      return prepared;
    },
    payWith: async (api, paymobUrl, method) => {
      const { client_secret } = await intention(paymobUrl);
      await fetch(`${url}/unifiedcheckout/`, {
        method: "POST",
        redirect: "manual",
        body: new URLSearchParams({
          clientSecret: client_secret,
          method: String(method),
          action: "pay",
        }),
      });
      const { transactions } = await intention(paymobUrl);
      const paid = transactions.at(-1) as Transaction;
      const prepared = await driver.again(paid.id);
      await driver.send(api, prepared);
      return prepared;
    },
    refunds: () => call<RefundCall[]>("GET", "/__test/refunds"),
    refundDirectly: async (transaction_id, amount) => {
      const res = await fetch(`${url}/api/acceptance/void_refund/refund`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Token sk_test" },
        body: JSON.stringify({ transaction_id, amount_cents: amount * 100 }),
      });
      return ((await res.json()) as { id: number }).id;
    },
    refundOutcome: (transaction_id, outcome) =>
      call<Prepared>("POST", "/__test/refund-outcome", { transaction_id, outcome }),
  };

  beforeAll(start);
  afterAll(stop);
  return driver;
}
