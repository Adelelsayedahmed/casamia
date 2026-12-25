// T002: the stand-in for Paymob (feature 004, research R13, contracts/paymob.md "The stand-in").
// Node's own test runner, no dependencies. Every call and page the contract names, and the test
// routes the backend's and the storefront's tests drive it with.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { DEFAULT_HMAC_SECRET, settingsFromEnv, startStandIn, type StandIn } from "../server.mjs";

const SECRET = "test-hmac-secret";

// The 20 fields of contracts/paymob.md step 1, in order, written out here again so the stand-in's
// own list is checked rather than reused.
const FIELDS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
];

type Json = Record<string, unknown>;

function at(obj: Json, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => (value as Json)[key], obj);
}

function hmacOf(obj: Json, secret = SECRET): string {
  const text = FIELDS.map((path) => String(at(obj, path))).join("");
  return createHmac("sha512", secret).update(text).digest("hex");
}

interface Received {
  path: string;
  query: URLSearchParams;
  body: { type: string; obj: Json };
}

/** A pretend backend that keeps every notice posted to it. */
async function startReceiver(): Promise<{
  url: string;
  received: Received[];
  close: () => Promise<void>;
}> {
  const received: Received[] = [];
  const server: Server = createServer((req: IncomingMessage, res) => {
    let text = "";
    req.on("data", (chunk: Buffer) => (text += chunk.toString()));
    req.on("end", () => {
      const url = new URL(req.url ?? "/", "http://x");
      received.push({
        path: url.pathname,
        query: url.searchParams,
        body: JSON.parse(text) as Received["body"],
      });
      res.writeHead(200).end("{}");
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${String(port)}`,
    received,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      }),
  };
}

let standIn: StandIn;
let receiver: Awaited<ReturnType<typeof startReceiver>>;

before(async () => {
  receiver = await startReceiver();
  standIn = await startStandIn({ port: 0, hmacSecret: SECRET, log: () => undefined });
});
after(async () => {
  await standIn.close();
  await receiver.close();
});
beforeEach(async () => {
  receiver.received.length = 0;
  await call("POST", "/__test/reset");
});

async function call(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<{ status: number; json: Json & Json[]; text: string; headers: Headers }> {
  const res = await fetch(`${standIn.url}${path}`, {
    method,
    redirect: "manual",
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json: json as Json & Json[], text, headers: res.headers };
}

const TOKEN = { authorization: "Token sk_test_casamia" };

/** contracts/paymob.md "Create an attempt", Mona's Nile sofa to Alexandria: 69,500. */
function intentionBody(over: Json = {}): Json {
  return {
    amount: 6950000,
    currency: "EGP",
    payment_methods: [1001, 1003],
    items: [
      { name: "Nile sofa", amount: 6800000, quantity: 1 },
      { name: "Delivery, Alexandria", amount: 150000, quantity: 1 },
    ],
    billing_data: {
      first_name: "Mona",
      last_name: "Hassan",
      email: "mona@example.com",
      phone_number: "+201001234567",
      country: "EG",
      state: "eg-alx",
      city: "Smouha",
      street: "14 Victor Emmanuel St",
      building: "5",
      floor: "3",
      apartment: "7",
    },
    special_reference: `payses_${String(Math.random()).slice(2)}`,
    notification_url: `${receiver.url}/hooks/paymob`,
    redirection_url: "http://localhost:3200/en/checkout/paying",
    expiration: 1800,
    ...over,
  };
}

async function createIntention(over: Json = {}): Promise<Json> {
  const res = await call("POST", "/v1/intention/", intentionBody(over), TOKEN);
  assert.equal(res.status, 201, res.text);
  return res.json;
}

function pagePath(intention: Json, publicKey = "pk_test_casamia"): string {
  return `/unifiedcheckout/?publicKey=${publicKey}&clientSecret=${String(intention.client_secret)}`;
}

async function press(intention: Json, action: string, method = "1001") {
  const form = new URLSearchParams({
    clientSecret: String(intention.client_secret),
    method,
    action,
  });
  return call("POST", "/unifiedcheckout/", form.toString(), {
    "content-type": "application/x-www-form-urlencoded",
  });
}

describe("creating an attempt (intention)", () => {
  it("answers the id, the order id and the client secret, and keeps the attempt", async () => {
    const body = intentionBody();
    const res = await call("POST", "/v1/intention/", body, TOKEN);
    assert.equal(res.status, 201);
    assert.match(String(res.json.id), /^pi_test_[0-9a-f]+$/);
    assert.equal(typeof res.json.intention_order_id, "number");
    assert.match(String(res.json.client_secret), /^csk_test_[0-9a-f]+$/);
    assert.equal(res.json.special_reference, body.special_reference);
    const kept = await call(
      "GET",
      `/__test/intentions?special_reference=${String(body.special_reference)}`,
    );
    assert.equal(kept.json.length, 1);
    assert.equal(kept.json[0]?.amount, 6950000);
    assert.deepEqual(kept.json[0].transactions, []);
    const all = await call("GET", "/__test/intentions");
    assert.equal(all.json.length, 1);
    const bySecret = await call(
      "GET",
      `/__test/intentions?client_secret=${String(res.json.client_secret)}`,
    );
    assert.equal(bySecret.json.length, 1);
    const none = await call("GET", "/__test/intentions?client_secret=csk_test_nope");
    assert.equal(none.json.length, 0);
  });

  it("gives every attempt its own order id", async () => {
    const one = await createIntention();
    const two = await createIntention();
    assert.notEqual(one.intention_order_id, two.intention_order_id);
  });

  it("refuses a call without the secret key", async () => {
    const res = await call("POST", "/v1/intention/", intentionBody());
    assert.equal(res.status, 401);
    const wrong = await call("POST", "/v1/intention/", intentionBody(), {
      authorization: "Bearer x",
    });
    assert.equal(wrong.status, 401);
  });

  const refused: [string, Json][] = [
    [
      "items that do not add up to the amount",
      { items: [{ name: "Nile sofa", amount: 6800000, quantity: 1 }] },
    ],
    ["an amount that is not a whole number of piasters", { amount: 69500.5 }],
    ["a zero amount", { amount: 0, items: [] }],
    ["another currency", { currency: "USD" }],
    ["no payment methods", { payment_methods: [] }],
    ["a method that is not a number", { payment_methods: ["card"] }],
    ["an item without a name", { items: [{ name: "", amount: 6950000, quantity: 1 }] }],
    [
      "an item quantity of 0",
      { items: [{ name: "Order at Casamia", amount: 6950000, quantity: 0 }] },
    ],
    ["items that are not a list", { items: "Nile sofa" }],
    [
      "billing data without a last name",
      { billing_data: { first_name: "Mona", email: "m@x.eg", phone_number: "+20100" } },
    ],
    ["no billing data", { billing_data: null }],
    ["no special reference", { special_reference: "" }],
    ["a notification address that is not one", { notification_url: "not a url" }],
    ["a return address that is not http", { redirection_url: "ftp://x/y" }],
    ["no expiration", { expiration: 0 }],
  ];
  for (const [what, over] of refused) {
    it(`refuses ${what}`, async () => {
      const res = await call("POST", "/v1/intention/", intentionBody(over), TOKEN);
      assert.equal(res.status, 400, res.text);
      assert.equal(typeof res.json.detail, "string");
    });
  }

  it("refuses a special reference used before", async () => {
    const body = intentionBody();
    await call("POST", "/v1/intention/", body, TOKEN);
    const again = await call("POST", "/v1/intention/", body, TOKEN);
    assert.equal(again.status, 400);
  });

  it("refuses a body that is not JSON, or is too large", async () => {
    const res = await call("POST", "/v1/intention/", "{not json", TOKEN);
    assert.equal(res.status, 400);
    const list = await call("POST", "/v1/intention/", "[1]", TOKEN);
    assert.equal(list.status, 400);
    const huge = await call(
      "POST",
      "/v1/intention/",
      JSON.stringify({ x: "a".repeat(1_100_000) }),
      TOKEN,
    );
    assert.equal(huge.status, 413);
  });
});

describe("the Unified Checkout page", () => {
  it("shows the amount, the items, the methods and Pay, Decline and Close", async () => {
    const intention = await createIntention({ payment_methods: [1001, 1003, 4242] });
    const res = await call("GET", pagePath(intention));
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /text\/html/);
    for (const text of [
      "EGP 69,500",
      "Nile sofa",
      "Delivery, Alexandria",
      "Card",
      "Mobile wallet",
      "Method 4242",
      ">Pay<",
      ">Decline<",
      ">Close<",
    ]) {
      assert.ok(res.text.includes(text), `the page shows ${text}`);
    }
  });

  it("escapes the item names", async () => {
    const intention = await createIntention({
      items: [{ name: "<b>Sofa & co</b>", amount: 6950000, quantity: 1 }],
    });
    const res = await call("GET", pagePath(intention));
    assert.ok(res.text.includes("&lt;b&gt;Sofa &amp; co&lt;/b&gt;"));
  });

  it("refuses an unknown attempt, a missing public key and an ended attempt", async () => {
    const unknown = await call("GET", "/unifiedcheckout/?publicKey=pk&clientSecret=csk_test_nope");
    assert.equal(unknown.status, 404);
    const intention = await createIntention();
    const noKey = await call("GET", pagePath(intention, ""));
    assert.equal(noKey.status, 400);
    const ended = await createIntention({ expiration: 1 });
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const res = await call("GET", pagePath(ended));
    assert.equal(res.status, 410);
    const pressed = await press(ended, "pay");
    assert.equal(pressed.status, 410);
    assert.equal(receiver.received.length, 0);
  });

  it("Pay posts a signed paid notice to the attempt's notification address, then sends the browser back", async () => {
    const intention = await createIntention({ special_reference: "payses_mona" });
    const res = await press(intention, "pay");
    assert.equal(res.status, 303);
    const location = new URL(res.headers.get("location") ?? "");
    assert.equal(
      `${location.origin}${location.pathname}`,
      "http://localhost:3200/en/checkout/paying",
    );
    assert.equal(location.searchParams.get("success"), "true");
    assert.equal(receiver.received.length, 1);
    const [notice] = receiver.received;
    assert.ok(notice);
    assert.equal(notice.path, "/hooks/paymob");
    assert.equal(notice.body.type, "TRANSACTION");
    const obj = notice.body.obj;
    assert.equal(notice.query.get("hmac"), hmacOf(obj));
    assert.equal(obj.success, true);
    assert.equal(obj.pending, false);
    assert.equal(obj.amount_cents, 6950000);
    assert.equal(obj.currency, "EGP");
    assert.equal(obj.integration_id, 1001);
    assert.equal(obj.is_refunded, false);
    assert.equal(obj.has_parent_transaction, false);
    assert.deepEqual(obj.source_data, { pan: "4242", sub_type: "Visa", type: "card" });
    const order = obj.order as Json;
    assert.equal(order.id, intention.intention_order_id);
    assert.equal(order.merchant_order_id, "payses_mona");
    assert.equal(location.searchParams.get("id"), String(obj.id));
    assert.equal(location.searchParams.get("merchant_order_id"), order.merchant_order_id);
  });

  it("Pay with a mobile wallet sends the wallet's number as the pan", async () => {
    const intention = await createIntention();
    await press(intention, "pay", "1003");
    const obj = receiver.received[0]?.body.obj as Json;
    assert.deepEqual(obj.source_data, { pan: "01010101010", sub_type: "wallet", type: "wallet" });
    assert.equal(obj.is_3d_secure, false);
  });

  it("Decline posts a signed declined notice and sends the browser back", async () => {
    const intention = await createIntention();
    const res = await press(intention, "decline");
    assert.equal(res.status, 303);
    assert.equal(new URL(res.headers.get("location") ?? "").searchParams.get("success"), "false");
    const obj = receiver.received[0]?.body.obj as Json;
    assert.equal(obj.success, false);
    assert.equal(obj.pending, false);
    assert.equal(receiver.received[0]?.query.get("hmac"), hmacOf(obj));
  });

  it("Close sends nothing and leaves the attempt open", async () => {
    const intention = await createIntention();
    const res = await press(intention, "close");
    assert.equal(res.status, 200);
    assert.match(res.text, /closed/i);
    assert.equal(receiver.received.length, 0);
    const kept = await call("GET", "/__test/intentions");
    assert.deepEqual(kept.json[0]?.transactions, []);
  });

  it("refuses an unknown attempt, method or button", async () => {
    const intention = await createIntention();
    const form = (fields: Record<string, string>) =>
      call("POST", "/unifiedcheckout/", new URLSearchParams(fields).toString(), {
        "content-type": "application/x-www-form-urlencoded",
      });
    assert.equal((await form({ clientSecret: "nope", method: "1001", action: "pay" })).status, 404);
    assert.equal((await press(intention, "pay", "1002")).status, 400);
    assert.equal((await press(intention, "refund")).status, 400);
    assert.equal(receiver.received.length, 0);
  });

  it("keeps a notice that can't be delivered, and the browser still goes back", async () => {
    const intention = await createIntention({
      notification_url: "http://127.0.0.1:9/hooks/paymob",
    });
    const res = await press(intention, "pay");
    assert.equal(res.status, 303);
    const deliveries = await call("GET", "/__test/deliveries");
    assert.equal(deliveries.json.length, 1);
    assert.equal(deliveries.json[0]?.status, null);
    assert.equal(typeof deliveries.json[0].error, "string");
  });
});

describe("refunds", () => {
  async function paid(): Promise<{ intention: Json; transaction: Json }> {
    const intention = await createIntention();
    await press(intention, "pay");
    const transaction = receiver.received[0]?.body.obj as Json;
    receiver.received.length = 0;
    return { intention, transaction };
  }

  it("refunds a paid transaction, answers the refund and posts its notice", async () => {
    const { transaction } = await paid();
    const res = await call(
      "POST",
      "/api/acceptance/void_refund/refund",
      { transaction_id: transaction.id, amount_cents: 2554700 },
      TOKEN,
    );
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.pending, false);
    assert.equal(res.json.amount_cents, 2554700);
    assert.equal(typeof res.json.id, "number");
    const refunds = await call("GET", "/__test/refunds");
    assert.deepEqual(
      refunds.json.map((r) => [r.transaction_id, r.amount_cents, r.result]),
      [[transaction.id, 2554700, "succeeded"]],
    );
    const notice = receiver.received[0]?.body.obj as Json;
    assert.equal(notice.has_parent_transaction, true);
    assert.equal(notice.is_refunded, true);
    assert.equal(notice.parent_transaction, transaction.id);
    assert.equal(receiver.received[0]?.query.get("hmac"), hmacOf(notice));
  });

  it("refuses more than is left to refund, and an unknown transaction", async () => {
    const { transaction } = await paid();
    const over = await call(
      "POST",
      "/api/acceptance/void_refund/refund",
      { transaction_id: transaction.id, amount_cents: 6950001 },
      TOKEN,
    );
    assert.equal(over.json.success, false);
    assert.equal(typeof (over.json.data as Json).message, "string");
    const unknown = await call(
      "POST",
      "/api/acceptance/void_refund/refund",
      { transaction_id: 1, amount_cents: 100 },
      TOKEN,
    );
    assert.equal(unknown.status, 404);
    const bad = await call(
      "POST",
      "/api/acceptance/void_refund/refund",
      { transaction_id: transaction.id, amount_cents: -5 },
      TOKEN,
    );
    assert.equal(bad.status, 400);
    const noKey = await call("POST", "/api/acceptance/void_refund/refund", {
      transaction_id: transaction.id,
      amount_cents: 100,
    });
    assert.equal(noKey.status, 401);
  });

  it("refuses with a message when asked to, and answers late when asked to", async () => {
    const { transaction } = await paid();
    await call("POST", "/__test/settings", { refunds: "refuse", refuseMessage: "Card expired" });
    const refusedRes = await call(
      "POST",
      "/api/acceptance/void_refund/refund",
      { transaction_id: transaction.id, amount_cents: 100 },
      TOKEN,
    );
    assert.equal(refusedRes.json.success, false);
    assert.equal((refusedRes.json.data as Json).message, "Card expired");
    await call("POST", "/__test/settings", { refunds: "late", refundDelayMs: 300 });
    const started = Date.now();
    const late = await call(
      "POST",
      "/api/acceptance/void_refund/refund",
      { transaction_id: transaction.id, amount_cents: 100 },
      TOKEN,
    );
    assert.ok(Date.now() - started >= 290);
    assert.equal(late.json.success, true);
    const refunds = await call("GET", "/__test/refunds");
    assert.deepEqual(
      refunds.json.map((r) => r.result),
      ["refused", "succeeded"],
    );
  });

  it("refuses late too, as it was set when it was asked", async () => {
    const { transaction } = await paid();
    await call("POST", "/__test/settings", { refunds: "refuse", refundDelayMs: 300 });
    const asked = call(
      "POST",
      "/api/acceptance/void_refund/refund",
      { transaction_id: transaction.id, amount_cents: 100 },
      TOKEN,
    );
    for (;;) if ((await call("GET", "/__test/refunds")).json.length === 1) break;
    await call("POST", "/__test/settings", { refunds: "succeed", refundDelayMs: 0 });
    assert.equal((await asked).json.success, false);
  });

  it("takes its time when asked to, until a test says what became of the refund", async () => {
    const { transaction } = await paid();
    const refund = (amount_cents: number) =>
      call(
        "POST",
        "/api/acceptance/void_refund/refund",
        { transaction_id: transaction.id, amount_cents },
        TOKEN,
      );
    const settle = (transaction_id: unknown, outcome: string) =>
      call("POST", "/__test/refund-outcome", { transaction_id, outcome });
    await call("POST", "/__test/settings", { refunds: "wait", refuseMessage: "Card closed" });
    const first = await refund(6950000);
    assert.equal(first.json.pending, true);
    assert.equal(first.json.success, false);
    assert.equal(receiver.received.length, 0);
    // Set aside meanwhile, given back once it fails.
    assert.equal((await refund(100)).json.id, null);
    assert.equal((await settle(first.json.id, "maybe")).status, 400);
    const failed = await settle(first.json.id, "failed");
    const obj = (failed.json.notice as Json).obj as Json;
    assert.equal(obj.pending, false);
    assert.equal(obj.success, false);
    assert.equal(obj.parent_transaction, transaction.id);
    assert.equal((obj.data as Json).message, "Card closed");
    assert.equal(failed.json.hmac, hmacOf(obj));
    const second = await refund(6950000);
    const made = await settle(second.json.id, "succeeded");
    assert.equal((made.json.transaction as Json).success, true);
    // Known no more as waiting, nor is a payment, an unknown number or no body at all.
    assert.equal((await settle(second.json.id, "succeeded")).status, 404);
    assert.equal((await settle(transaction.id, "succeeded")).status, 404);
    assert.equal((await settle(1, "succeeded")).status, 404);
    assert.equal((await call("POST", "/__test/refund-outcome", [])).status, 404);
    const refunds = await call("GET", "/__test/refunds");
    assert.deepEqual(
      refunds.json.map((r) => r.result),
      ["waiting", "refused", "waiting"],
    );
  });

  it("refuses a declined transaction", async () => {
    const intention = await createIntention();
    await press(intention, "decline");
    const transaction = receiver.received[0]?.body.obj as Json;
    const res = await call(
      "POST",
      "/api/acceptance/void_refund/refund",
      { transaction_id: transaction.id, amount_cents: 100 },
      TOKEN,
    );
    assert.equal(res.json.success, false);
  });
});

describe("the inquiry", () => {
  it("gives a token for an API key, then answers the order and its transactions", async () => {
    const intention = await createIntention();
    await press(intention, "pay");
    const token = await call("POST", "/api/auth/tokens", { api_key: "ak_test" });
    assert.equal(token.status, 201);
    const calls = await call("GET", "/__test/calls");
    assert.deepEqual(calls.json, [
      "POST /v1/intention/",
      "POST /unifiedcheckout/",
      "POST /api/auth/tokens",
    ]);
    assert.equal(typeof token.json.token, "string");
    const order = await call(
      "GET",
      `/api/ecommerce/orders/${String(intention.intention_order_id)}`,
      undefined,
      {
        authorization: `Bearer ${String(token.json.token)}`,
      },
    );
    assert.equal(order.status, 200);
    assert.equal(order.json.id, intention.intention_order_id);
    assert.equal(order.json.amount_cents, 6950000);
    assert.equal(order.json.currency, "EGP");
    const transactions = order.json.transactions as Json[];
    assert.equal(transactions.length, 1);
    assert.equal(transactions[0]?.success, true);
  });

  it("answers a changed amount, order or currency when a test asks", async () => {
    const intention = await createIntention();
    await press(intention, "pay");
    const token = await call("POST", "/api/auth/tokens", { api_key: "ak_test" });
    const path = `/api/ecommerce/orders/${String(intention.intention_order_id)}`;
    const ask = async () =>
      (
        (
          await call("GET", path, undefined, {
            authorization: `Bearer ${String(token.json.token)}`,
          })
        ).json.transactions as Json[]
      )[0] as Json;
    const honest = await ask();
    const changed: Record<string, Json> = {};
    for (const tamper of ["amount", "order", "currency"]) {
      assert.equal((await call("POST", "/__test/settings", { inquiryTamper: tamper })).status, 200);
      changed[tamper] = await ask();
    }
    assert.equal(changed.amount?.amount_cents, Number(honest.amount_cents) + 100);
    assert.equal((changed.order?.order as Json).id, Number((honest.order as Json).id) + 1);
    assert.equal(
      (changed.order?.order as Json).merchant_order_id,
      (honest.order as Json).merchant_order_id,
    );
    assert.equal(changed.currency?.currency, "USD");
    await call("POST", "/__test/settings", { inquiryTamper: "none" });
    assert.deepEqual(await ask(), honest);
    const refused = await call("POST", "/__test/settings", { inquiryTamper: "pounds" });
    assert.equal(refused.status, 400);
    assert.equal(refused.json.detail, "inquiryTamper is none, amount, order or currency.");
  });

  it("marks a payment with money gone back, and lists its refunds unless a test leaves them out", async () => {
    const intention = await createIntention();
    await press(intention, "pay");
    const token = await call("POST", "/api/auth/tokens", { api_key: "ak_test" });
    const ask = async () => {
      const path = `/api/ecommerce/orders/${String(intention.intention_order_id)}`;
      const headers = { authorization: `Bearer ${String(token.json.token)}` };
      const { json } = await call("GET", path, undefined, headers);
      return (json.transactions as Json[]).map((t) => [t.has_parent_transaction, t.is_refunded]);
    };
    const paid = receiver.received[0]?.body.obj as Json;
    const refund = () =>
      call(
        "POST",
        "/api/acceptance/void_refund/refund",
        { transaction_id: paid.id, amount_cents: 100 },
        TOKEN,
      );
    await call("POST", "/__test/settings", { refunds: "wait" });
    const outcomes: [string, boolean][] = [
      ["failed", false],
      ["succeeded", true],
    ];
    for (const [outcome, marked] of outcomes) {
      const { json } = await refund();
      await call("POST", "/__test/refund-outcome", { transaction_id: json.id, outcome });
      assert.deepEqual((await ask())[0], [false, marked]);
    }
    await call("POST", "/__test/settings", { refunds: "succeed" });
    await refund();
    assert.equal((await ask()).length, 4);
    await call("POST", "/__test/settings", { inquiryRefunds: false });
    assert.deepEqual(await ask(), [[false, true]]);
    const refused = await call("POST", "/__test/settings", { inquiryRefunds: "no" });
    assert.equal(refused.json.detail, "inquiryRefunds is true or false.");
  });

  it("refuses an empty API key, a missing or wrong token and an unknown order", async () => {
    assert.equal((await call("POST", "/api/auth/tokens", { api_key: "" })).status, 403);
    const intention = await createIntention();
    const path = `/api/ecommerce/orders/${String(intention.intention_order_id)}`;
    assert.equal((await call("GET", path)).status, 401);
    assert.equal(
      (await call("GET", path, undefined, { authorization: "Bearer nope" })).status,
      401,
    );
    const token = await call("POST", "/api/auth/tokens", { api_key: "ak_test" });
    const unknown = await call("GET", "/api/ecommerce/orders/1", undefined, {
      authorization: `Bearer ${String(token.json.token)}`,
    });
    assert.equal(unknown.status, 404);
  });
});

describe("the test routes", () => {
  it("sends a new paid, declined or pending notice for an attempt", async () => {
    const intention = await createIntention();
    for (const outcome of ["paid", "declined", "pending"]) {
      const res = await call("POST", "/__test/notice", { intention_id: intention.id, outcome });
      assert.equal(res.status, 200, res.text);
    }
    assert.deepEqual(
      receiver.received.map((n) => [n.body.obj.success, n.body.obj.pending]),
      [
        [true, false],
        [false, false],
        [false, true],
      ],
    );
    const ids = new Set(receiver.received.map((n) => n.body.obj.id));
    assert.equal(ids.size, 3);
  });

  it("sends a notice again, as it was", async () => {
    const intention = await createIntention();
    await press(intention, "pay");
    const first = receiver.received[0];
    assert.ok(first);
    await call("POST", "/__test/notice", { transaction_id: first.body.obj.id });
    await call("POST", "/__test/notice", { transaction_id: first.body.obj.id });
    assert.equal(receiver.received.length, 3);
    for (const notice of receiver.received) {
      assert.deepEqual(notice.body, first.body);
      assert.equal(notice.query.get("hmac"), first.query.get("hmac"));
    }
  });

  it("answers a notice without sending it, for a test that sends it itself", async () => {
    const intention = await createIntention();
    const res = await call("POST", "/__test/notice", {
      intention_id: intention.id,
      outcome: "paid",
      deliver: false,
    });
    assert.equal(receiver.received.length, 0);
    const notice = res.json.notice as { type: string; obj: Json };
    assert.equal(notice.type, "TRANSACTION");
    assert.equal(res.json.hmac, hmacOf(notice.obj));
    assert.equal(res.json.delivered, null);
  });

  it("sends a notice with a wrong HMAC, amount, order, currency or an amount in pounds", async () => {
    const intention = await createIntention();
    const send = async (tamper: string) => {
      const res = await call("POST", "/__test/notice", {
        intention_id: intention.id,
        outcome: "paid",
        tamper,
      });
      assert.equal(res.status, 200, res.text);
      return receiver.received.at(-1) as Received;
    };
    const wrongHmac = await send("hmac");
    assert.notEqual(wrongHmac.query.get("hmac"), hmacOf(wrongHmac.body.obj));
    const noHmac = await send("no_hmac");
    assert.equal(noHmac.query.get("hmac"), null);
    const amount = await send("amount");
    assert.equal(amount.body.obj.amount_cents, 6950100);
    assert.equal(amount.query.get("hmac"), hmacOf(amount.body.obj));
    const order = await send("order");
    assert.notEqual((order.body.obj.order as Json).id, intention.intention_order_id);
    assert.equal(order.query.get("hmac"), hmacOf(order.body.obj));
    const currency = await send("currency");
    assert.equal(currency.body.obj.currency, "USD");
    const pounds = await send("pounds");
    assert.equal(pounds.body.obj.amount_cents, 69500);
    assert.equal(pounds.query.get("hmac"), hmacOf(pounds.body.obj));
  });

  it("sends a notice late: answers at once and delivers it after the delay", async () => {
    const intention = await createIntention();
    const res = await call("POST", "/__test/notice", {
      intention_id: intention.id,
      outcome: "paid",
      delay_ms: 200,
    });
    assert.equal(res.status, 202);
    assert.equal(receiver.received.length, 0);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(receiver.received.length, 1);
  });

  it("refuses an unknown attempt, transaction, outcome or tamper", async () => {
    const intention = await createIntention();
    assert.equal(
      (await call("POST", "/__test/notice", { intention_id: "pi_test_nope", outcome: "paid" }))
        .status,
      404,
    );
    assert.equal((await call("POST", "/__test/notice", { transaction_id: 1 })).status, 404);
    assert.equal(
      (await call("POST", "/__test/notice", { intention_id: intention.id, outcome: "won" })).status,
      400,
    );
    assert.equal(
      (
        await call("POST", "/__test/notice", {
          intention_id: intention.id,
          outcome: "paid",
          tamper: "nope",
        })
      ).status,
      400,
    );
    assert.equal((await call("POST", "/__test/notice", {})).status, 400);
  });

  it("can lose notices: Pay still sends the browser back and the inquiry still knows", async () => {
    await call("POST", "/__test/settings", { deliverNotices: false });
    const intention = await createIntention();
    const res = await press(intention, "pay");
    assert.equal(res.status, 303);
    assert.equal(receiver.received.length, 0);
    const kept = await call("GET", "/__test/intentions");
    assert.equal((kept.json[0]?.transactions as Json[]).length, 1);
  });

  it("can be down for every Paymob call while its test routes still answer", async () => {
    const intention = await createIntention();
    const settings = await call("POST", "/__test/settings", { outage: true });
    assert.equal(settings.json.outage, true);
    assert.equal((await call("POST", "/v1/intention/", intentionBody(), TOKEN)).status, 503);
    assert.equal((await call("GET", pagePath(intention))).status, 503);
    assert.equal((await call("POST", "/api/auth/tokens", { api_key: "ak" })).status, 503);
    assert.equal((await call("GET", "/__test/intentions")).status, 200);
    await call("POST", "/__test/reset");
    assert.equal((await call("POST", "/v1/intention/", intentionBody(), TOKEN)).status, 201);
  });

  it("refuses unknown settings", async () => {
    assert.equal((await call("POST", "/__test/settings", { refunds: "sometimes" })).status, 400);
    assert.equal((await call("POST", "/__test/settings", { outage: "yes" })).status, 400);
    assert.equal((await call("POST", "/__test/settings", { refundDelayMs: -1 })).status, 400);
    assert.equal((await call("POST", "/__test/settings", { colour: "red" })).status, 400);
    assert.equal((await call("POST", "/__test/settings", { refuseMessage: " " })).status, 400);
    assert.equal((await call("POST", "/__test/settings", "[1]")).status, 400);
    assert.equal((await call("POST", "/__test/notice", "[1]")).status, 400);
    assert.equal((await call("GET", "/__test/nothing")).status, 404);
  });

  it("refuses a page address without the client secret or the public key", async () => {
    assert.equal((await call("GET", "/unifiedcheckout/?publicKey=pk")).status, 404);
    assert.equal((await call("GET", "/unifiedcheckout/?clientSecret=csk_test_x")).status, 400);
  });

  it("drops a late notice when it is stopped first", async () => {
    const other = await startStandIn({ port: 0, hmacSecret: SECRET, log: () => undefined });
    const post = (path: string, body: unknown) =>
      fetch(`${other.url}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...TOKEN },
        body: JSON.stringify(body),
      });
    const intention = (await (await post("/v1/intention/", intentionBody())).json()) as Json;
    await post("/__test/notice", { intention_id: intention.id, outcome: "paid", delay_ms: 300 });
    await other.close();
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert.equal(receiver.received.length, 0);
  });

  it("answers 404 for anything else", async () => {
    assert.equal((await call("GET", "/nothing")).status, 404);
    assert.equal((await call("DELETE", "/v1/intention/")).status, 404);
  });
});

describe("notice addresses on this machine", () => {
  let aliased: StandIn;
  afterEach(async () => {
    await aliased.close();
  });

  it("sends a notice for localhost to the alias, as a container reaches the host", async () => {
    aliased = await startStandIn({
      port: 0,
      hmacSecret: SECRET,
      localhostAlias: "127.0.0.1",
      log: () => undefined,
    });
    const port = new URL(receiver.url).port;
    const res = await fetch(`${aliased.url}/v1/intention/`, {
      method: "POST",
      headers: { "content-type": "application/json", ...TOKEN },
      body: JSON.stringify(
        intentionBody({ notification_url: `http://localhost:${port}/hooks/paymob` }),
      ),
    });
    const intention = (await res.json()) as Json;
    await fetch(`${aliased.url}/__test/notice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ intention_id: intention.id, outcome: "paid" }),
    });
    const deliveries = (await (await fetch(`${aliased.url}/__test/deliveries`)).json()) as Json[];
    assert.equal(
      deliveries[0]?.url,
      `http://127.0.0.1:${port}/hooks/paymob?hmac=${String(receiver.received.at(-1)?.query.get("hmac"))}`,
    );
    assert.equal(deliveries[0].status, 200);
  });

  it("sends a notice for 127.0.0.1 to the alias too, and leaves any other address", async () => {
    aliased = await startStandIn({
      port: 0,
      hmacSecret: SECRET,
      localhostAlias: "127.0.0.1",
      log: () => undefined,
    });
    const port = new URL(receiver.url).port;
    for (const host of ["127.0.0.1", "127.0.0.2"]) {
      const res = await fetch(`${aliased.url}/v1/intention/`, {
        method: "POST",
        headers: { "content-type": "application/json", ...TOKEN },
        body: JSON.stringify(
          intentionBody({ notification_url: `http://${host}:${port}/hooks/paymob` }),
        ),
      });
      const intention = (await res.json()) as Json;
      await fetch(`${aliased.url}/__test/notice`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ intention_id: intention.id, outcome: "paid", tamper: "no_hmac" }),
      });
    }
    const deliveries = (await (await fetch(`${aliased.url}/__test/deliveries`)).json()) as Json[];
    assert.deepEqual(
      deliveries.map((d) => d.url),
      [`http://127.0.0.1:${port}/hooks/paymob`, `http://127.0.0.2:${port}/hooks/paymob`],
    );
  });
});

describe("starting", () => {
  it("reads PORT, PAYMOB_HMAC_SECRET and LOCALHOST_ALIAS, with 8030 and the stand-in's own secret by default", () => {
    assert.deepEqual(settingsFromEnv({}), {
      port: 8030,
      host: "0.0.0.0",
      hmacSecret: DEFAULT_HMAC_SECRET,
      localhostAlias: "",
    });
    assert.deepEqual(
      settingsFromEnv({
        PORT: " 9030 ",
        PAYMOB_HMAC_SECRET: "s",
        LOCALHOST_ALIAS: "host.docker.internal",
      }),
      { port: 9030, host: "0.0.0.0", hmacSecret: "s", localhostAlias: "host.docker.internal" },
    );
    assert.throws(() => settingsFromEnv({ PORT: "eighty" }), /PORT must be a port number/);
  });

  it("main.mjs starts it from the environment", async () => {
    process.env.PORT = "0";
    const { standIn: started } = (await import("../main.mjs")) as { standIn: StandIn };
    const res = await fetch(`${started.url}/__test/intentions`);
    assert.equal(res.status, 200);
    await started.close();
  });
});
