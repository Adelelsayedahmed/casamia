import type { ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { spawnStandIn, stopStandIn } from "../../../../integration-tests/paymob";
import { PaymobClient, PaymobUnavailable, type IntentionInput } from "../client";
import type { PaymobSettings } from "../settings";

// T009: the calls to Paymob (contracts/paymob.md "Calls out", research R2, R7, R10), against the
// running Paymob stand-in (tools/paymob-stand-in), and against a server of the test's own for the
// answers the stand-in never gives: none at all, or a malformed one.
jest.setTimeout(60_000);

let child: ChildProcess;
let base: string;

beforeAll(async () => {
  const started = await spawnStandIn("0", "stand-in-hmac-secret");
  child = started.child;
  base = started.url;
});
afterAll(async () => {
  await stopStandIn(child);
});

async function standIn<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return (await res.json()) as T;
}

beforeEach(async () => {
  await standIn("POST", "/__test/reset");
});

const settings = (over: Partial<PaymobSettings> = {}): PaymobSettings => ({
  baseUrl: base,
  secretKey: "sk_test",
  publicKey: "pk_test",
  hmacSecret: "stand-in-hmac-secret",
  apiKey: "ak_test",
  integrations: [
    { method: "card", id: 1001 },
    { method: "wallet", id: 1003 },
  ],
  ...over,
});

let reference = 0;
const mona = (over: Partial<IntentionInput> = {}): IntentionInput => ({
  amount: 69_500,
  items: [{ name: "Order at Casamia", amount: 69_500, quantity: 1 }],
  billing: {
    name: "Mona Hassan",
    email: "mona@example.com",
    phone: "+201001234567",
    governorate: "ALX",
    city: "Smouha",
    street: "14 Victor Emmanuel St",
    building: "5",
    floor: "3",
    apartment: "7",
  },
  reference: `payses_${String((reference += 1))}`,
  notificationUrl: "http://localhost:9000/hooks/paymob",
  redirectionUrl: "http://localhost:3200/en/checkout/paying",
  expiresInSeconds: 1800,
  ...over,
});

interface KeptIntention {
  id: string;
  amount: number;
  currency: string;
  payment_methods: number[];
  items: { name: string; amount: number; quantity: number }[];
  billing_data: Record<string, string>;
  special_reference: string;
  notification_url: string;
  redirection_url: string;
  expiration: number;
}

/** A server that answers as a test asks: never, or with this status and body. */
async function oddServer(
  answer: "never" | "cut" | { status: number; body: string },
): Promise<{ url: string; close: () => Promise<void> }> {
  const server: Server = createServer((_req, res) => {
    if (answer === "cut") res.destroy();
    else if (answer !== "never")
      res.writeHead(answer.status, { "content-type": "application/json" }).end(answer.body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${String(port)}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}

describe("creating an attempt", () => {
  it("sends Paymob the amount in piasters, the ways, the items, the billing data and the addresses", async () => {
    const client = new PaymobClient(settings());
    const input = mona();
    const intention = await client.createIntention(input);
    expect(intention.intentionId).toMatch(/^pi_test_/);
    expect(typeof intention.intentionOrderId).toBe("number");
    expect(intention.clientSecret).toMatch(/^csk_test_/);
    const [kept] = await standIn<KeptIntention[]>(
      "GET",
      `/__test/intentions?special_reference=${input.reference}`,
    );
    expect(kept).toMatchObject({
      id: intention.intentionId,
      amount: 6_950_000,
      currency: "EGP",
      payment_methods: [1001, 1003],
      items: [{ name: "Order at Casamia", amount: 6_950_000, quantity: 1 }],
      billing_data: {
        first_name: "Mona",
        last_name: "Hassan",
        email: "mona@example.com",
        phone_number: "+201001234567",
        country: "EG",
        state: "ALX",
        city: "Smouha",
        street: "14 Victor Emmanuel St",
        building: "5",
        floor: "3",
        apartment: "7",
      },
      notification_url: "http://localhost:9000/hooks/paymob",
      redirection_url: "http://localhost:3200/en/checkout/paying",
      expiration: 1800,
    });
  });

  it("splits a long name at its last word, gives a one-word name a dash, and fills empty parts with NA", async () => {
    const client = new PaymobClient(settings());
    const long = mona({ billing: { ...mona().billing, name: "  Mona  Ali Hassan " } });
    await client.createIntention(long);
    const one = mona({
      billing: { ...mona().billing, name: "Mona", building: "", floor: "", apartment: "" },
    });
    await client.createIntention(one);
    const [first] = await standIn<KeptIntention[]>(
      "GET",
      `/__test/intentions?special_reference=${long.reference}`,
    );
    expect(first?.billing_data).toMatchObject({ first_name: "Mona Ali", last_name: "Hassan" });
    const [second] = await standIn<KeptIntention[]>(
      "GET",
      `/__test/intentions?special_reference=${one.reference}`,
    );
    expect(second?.billing_data).toMatchObject({
      first_name: "Mona",
      last_name: "-",
      building: "NA",
      floor: "NA",
      apartment: "NA",
    });
  });

  it("sends several items each in piasters", async () => {
    const client = new PaymobClient(settings());
    const input = mona({
      amount: 2_000,
      items: [
        { name: "Cushion", amount: 500, quantity: 2 },
        { name: "Delivery, Giza", amount: 1_000, quantity: 1 },
      ],
    });
    await client.createIntention(input);
    const [kept] = await standIn<KeptIntention[]>(
      "GET",
      `/__test/intentions?special_reference=${input.reference}`,
    );
    expect(kept?.items).toEqual([
      { name: "Cushion", amount: 50_000, quantity: 2 },
      { name: "Delivery, Giza", amount: 100_000, quantity: 1 },
    ]);
  });

  it("is unavailable when Paymob refuses, is down, can't be reached, is too slow or answers nonsense", async () => {
    const client = new PaymobClient(settings());
    const input = mona();
    await client.createIntention(input);
    await expect(client.createIntention(input)).rejects.toThrow(PaymobUnavailable);
    await standIn("POST", "/__test/settings", { outage: true });
    await expect(client.createIntention(mona())).rejects.toThrow("Paymob answered 503");
    await expect(
      new PaymobClient(settings({ baseUrl: "http://127.0.0.1:9" })).createIntention(mona()),
    ).rejects.toThrow(PaymobUnavailable);
    const silent = await oddServer("never");
    await expect(
      new PaymobClient(settings({ baseUrl: silent.url }), { intentionMs: 200 }).createIntention(
        mona(),
      ),
    ).rejects.toThrow(PaymobUnavailable);
    await silent.close();
    const odd = await oddServer({ status: 201, body: '{"id":"pi_1"}' });
    await expect(
      new PaymobClient(settings({ baseUrl: odd.url })).createIntention(mona()),
    ).rejects.toThrow("Paymob's answer could not be read");
    await odd.close();
    const notJson = await oddServer({ status: 201, body: "<html>" });
    await expect(
      new PaymobClient(settings({ baseUrl: notJson.url })).createIntention(mona()),
    ).rejects.toThrow("Paymob's answer could not be read");
    await notJson.close();
  });
});

describe("the payment page", () => {
  it("is Unified Checkout with the public key and the attempt's client secret", () => {
    expect(
      new PaymobClient(settings({ baseUrl: "https://accept.paymob.com" })).checkoutUrl(
        "csk_test_1 2",
      ),
    ).toBe(
      "https://accept.paymob.com/unifiedcheckout/?publicKey=pk_test&clientSecret=csk_test_1+2",
    );
  });
});

async function paidTransaction(client: PaymobClient): Promise<{ id: number; orderId: number }> {
  const input = mona();
  const intention = await client.createIntention(input);
  const answer = await standIn<{ transaction: { id: number } }>("POST", "/__test/notice", {
    intention_id: intention.intentionId,
    outcome: "paid",
    deliver: false,
  });
  return { id: answer.transaction.id, orderId: intention.intentionOrderId };
}

describe("refunds", () => {
  it("refunds in piasters and answers the refund's id", async () => {
    const client = new PaymobClient(settings());
    const { id } = await paidTransaction(client);
    const answer = await client.refund(id, 25_547);
    expect(answer).toEqual({ status: "succeeded", refundId: expect.any(Number) });
    expect(await standIn("GET", "/__test/refunds")).toEqual([
      { transaction_id: id, amount_cents: 2_554_700, result: "succeeded" },
    ]);
  });

  it("keeps Paymob's message when it refuses", async () => {
    const client = new PaymobClient(settings());
    const { id } = await paidTransaction(client);
    await standIn("POST", "/__test/settings", { refunds: "refuse", refuseMessage: "Card expired" });
    expect(await client.refund(id, 100)).toEqual({ status: "failed", failure: "Card expired" });
  });

  it("fails when Paymob doesn't know the payment or turns the call down", async () => {
    const client = new PaymobClient(settings());
    expect(await client.refund(1, 100)).toEqual({
      status: "failed",
      failure: "Transaction not found.",
    });
    const { id } = await paidTransaction(client);
    expect(await client.refund(id, 1_000_000)).toEqual({
      status: "failed",
      failure: "The refund is more than is left to refund.",
    });
    const refused = await oddServer({ status: 400, body: "<html>" });
    expect(await new PaymobClient(settings({ baseUrl: refused.url })).refund(1, 100)).toEqual({
      status: "failed",
      failure: "Paymob answered 400",
    });
    await refused.close();
  });

  it("fails when Paymob can't be reached: no refund was made", async () => {
    // An address nobody listens on any more.
    const gone = await oddServer("never");
    await gone.close();
    expect(await new PaymobClient(settings({ baseUrl: gone.url })).refund(1, 100)).toEqual({
      status: "failed",
      failure: "Paymob could not be reached",
    });
  });

  it("is pending when Paymob is too slow, down, or says it is still working on it", async () => {
    const silent = await oddServer("never");
    expect(
      await new PaymobClient(settings({ baseUrl: silent.url }), { refundMs: 200 }).refund(1, 100),
    ).toEqual({
      status: "pending",
      refundId: null,
    });
    await silent.close();
    const down = await oddServer({ status: 502, body: "" });
    expect(await new PaymobClient(settings({ baseUrl: down.url })).refund(1, 100)).toEqual({
      status: "pending",
      refundId: null,
    });
    await down.close();
    const working = await oddServer({
      status: 200,
      body: '{"id":77,"success":false,"pending":true}',
    });
    expect(await new PaymobClient(settings({ baseUrl: working.url })).refund(1, 100)).toEqual({
      status: "pending",
      refundId: 77,
    });
    await working.close();
    // Not made until it is no longer pending, whatever else the answer says.
    const both = await oddServer({ status: 200, body: '{"id":78,"success":true,"pending":true}' });
    expect(await new PaymobClient(settings({ baseUrl: both.url })).refund(1, 100)).toEqual({
      status: "pending",
      refundId: 78,
    });
    await both.close();
    const odd = await oddServer({ status: 200, body: '{"success":true,"pending":false}' });
    expect(await new PaymobClient(settings({ baseUrl: odd.url })).refund(1, 100)).toEqual({
      status: "pending",
      refundId: null,
    });
    await odd.close();
  });

  it("is pending when the connection is cut after asking: the refund may have been made", async () => {
    const cut = await oddServer("cut");
    expect(await new PaymobClient(settings({ baseUrl: cut.url })).refund(1, 100)).toEqual({
      status: "pending",
      refundId: null,
    });
    await cut.close();
  });

  it("is pending when Paymob's answer can't be read", async () => {
    const odd = await oddServer({ status: 200, body: "<html>" });
    expect(await new PaymobClient(settings({ baseUrl: odd.url })).refund(1, 100)).toEqual({
      status: "pending",
      refundId: null,
    });
    await odd.close();
  });

  it("fails with a plain message when Paymob refuses without one", async () => {
    const bare = await oddServer({ status: 200, body: '{"success":false,"pending":false}' });
    expect(await new PaymobClient(settings({ baseUrl: bare.url })).refund(1, 100)).toEqual({
      status: "failed",
      failure: "Paymob refused the refund",
    });
    await bare.close();
  });
});

// Feature 006, US3: the launch check asks Paymob whether it takes the key, and makes no payment.
describe("the key", () => {
  it("is taken or turned down by Paymob, in one question", async () => {
    expect(await new PaymobClient(settings()).takesKey()).toBe(true);
    expect(await standIn<string[]>("GET", "/__test/calls")).toEqual(["POST /api/auth/tokens"]);
    expect(await new PaymobClient(settings({ apiKey: " " })).takesKey()).toBe(false);
  });

  it("is not judged while Paymob is down or silent", async () => {
    await standIn("POST", "/__test/settings", { outage: true });
    await expect(new PaymobClient(settings()).takesKey()).rejects.toThrow("Paymob answered 503");
    const silent = await oddServer("never");
    await expect(
      new PaymobClient(settings({ baseUrl: silent.url }), { inquiryMs: 200 }).takesKey(),
    ).rejects.toThrow(PaymobUnavailable);
    await silent.close();
  });
});

describe("the inquiry", () => {
  it("answers the attempt's transactions, with one token kept between questions", async () => {
    const client = new PaymobClient(settings());
    const { id, orderId } = await paidTransaction(client);
    const first = await client.inquire(orderId);
    expect(first.map((t) => [t.id, t.success, t.pending, t.amount_cents])).toEqual([
      [id, true, false, 6_950_000],
    ]);
    expect(first[0]?.order.id).toBe(orderId);
    await client.inquire(orderId);
    const calls = await standIn<string[]>("GET", "/__test/calls");
    expect(calls.filter((c) => c === "POST /api/auth/tokens")).toHaveLength(1);
    expect(calls.filter((c) => c.startsWith("GET /api/ecommerce/orders/"))).toHaveLength(2);
  });

  it("asks for a new token once the old one is 50 minutes old, or refused", async () => {
    const client = new PaymobClient(settings(), { tokenMs: 50 });
    const { orderId } = await paidTransaction(client);
    await client.inquire(orderId);
    await new Promise((resolve) => setTimeout(resolve, 80));
    await client.inquire(orderId);
    let calls = await standIn<string[]>("GET", "/__test/calls");
    expect(calls.filter((c) => c === "POST /api/auth/tokens")).toHaveLength(2);
    // The stand-in forgets its tokens: the kept one is refused, and a new one is asked for once.
    await standIn("POST", "/__test/reset");
    expect(await client.inquire(orderId)).toEqual([]);
    calls = await standIn<string[]>("GET", "/__test/calls");
    expect(calls).toEqual([
      `GET /api/ecommerce/orders/${String(orderId)}`,
      "POST /api/auth/tokens",
      `GET /api/ecommerce/orders/${String(orderId)}`,
    ]);
  });

  it("is unavailable when Paymob goes down after giving a token", async () => {
    const client = new PaymobClient(settings());
    const { orderId } = await paidTransaction(client);
    await client.inquire(orderId);
    await standIn("POST", "/__test/settings", { outage: true });
    await expect(client.inquire(orderId)).rejects.toThrow("Paymob answered 503");
  });

  it("is unavailable when Paymob can't be reached any more after giving a token", async () => {
    const paymob = await oddServer({ status: 201, body: '{"token":"t"}' });
    const client = new PaymobClient(settings({ baseUrl: paymob.url }));
    await expect(client.inquire(1)).rejects.toThrow("Paymob's answer could not be read");
    await paymob.close();
    const asked = client.inquire(1);
    await expect(asked).rejects.toThrow(PaymobUnavailable);
    await expect(asked).rejects.toThrow("Paymob could not be reached");
  });

  it("answers nothing for an attempt Paymob doesn't know", async () => {
    expect(await new PaymobClient(settings()).inquire(1)).toEqual([]);
  });

  it("is unavailable when Paymob is down, too slow, turns the key down or answers nonsense", async () => {
    await standIn("POST", "/__test/settings", { outage: true });
    await expect(new PaymobClient(settings()).inquire(1)).rejects.toThrow(PaymobUnavailable);
    await standIn("POST", "/__test/reset");
    await expect(new PaymobClient(settings({ apiKey: " " })).inquire(1)).rejects.toThrow(
      "Paymob answered 403",
    );
    const silent = await oddServer("never");
    await expect(
      new PaymobClient(settings({ baseUrl: silent.url }), { inquiryMs: 200 }).inquire(1),
    ).rejects.toThrow(PaymobUnavailable);
    await silent.close();
    const odd = await oddServer({ status: 201, body: '{"token":"t","transactions":"none"}' });
    await expect(new PaymobClient(settings({ baseUrl: odd.url })).inquire(1)).rejects.toThrow(
      "Paymob's answer could not be read",
    );
    await odd.close();
    const noToken = await oddServer({ status: 201, body: "{}" });
    await expect(new PaymobClient(settings({ baseUrl: noToken.url })).inquire(1)).rejects.toThrow(
      "Paymob's answer could not be read",
    );
    await noToken.close();
  });
});
