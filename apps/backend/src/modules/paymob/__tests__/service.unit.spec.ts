import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { IPaymentProvider } from "@medusajs/framework/types";
import { spawnStandIn, stopStandIn } from "../../../../integration-tests/paymob";
import { PaymobClient } from "../client";
import PaymobProviderService from "../service";
import type { PaymobSettings } from "../settings";

// T011: the `paymob` payment provider (research R1, data-model.md D29). It records an attempt's
// data on Medusa's payment session and payment; it never asks Paymob whether something is paid, so
// nothing can talk it into "paid". The attempt itself is made at Paymob by the hold workflow
// (research R2), so the shopper's details never sit in the session.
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
beforeEach(async () => {
  await fetch(`${base}/__test/reset`, { method: "POST" });
});

const settings = (): PaymobSettings => ({
  baseUrl: base,
  secretKey: "sk_test",
  publicKey: "pk_test",
  hmacSecret: "stand-in-hmac-secret",
  apiKey: "ak_test",
  integrations: [{ method: "card", id: 1001 }],
});

const provider = (options: { settings: PaymobSettings | null } = { settings: settings() }) =>
  new PaymobProviderService({}, options);

const attempt = {
  intention_id: "pi_test_1",
  intention_order_id: 5001,
  client_secret: "csk_test_1",
  expires_at: "2026-12-24T12:30:00.000Z",
};
const paid = {
  ...attempt,
  transaction_id: 9001,
  method: "card",
  card_last4: "4242",
  paid_at: "2026-12-24T12:05:00.000Z",
};

/** A paid transaction at the stand-in, to refund. */
async function paidTransaction(): Promise<number> {
  const intention = await new PaymobClient(settings()).createIntention({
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
    reference: `payses_${String(Date.now())}`,
    notificationUrl: "http://localhost:9000/hooks/paymob",
    redirectionUrl: "http://localhost:3200/en/checkout/paying",
    expiresInSeconds: 1800,
  });
  const res = await fetch(`${base}/__test/notice`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ intention_id: intention.intentionId, outcome: "paid", deliver: false }),
  });
  return ((await res.json()) as { transaction: { id: number } }).transaction.id;
}

describe("the paymob provider", () => {
  it("is the provider `paymob` (Medusa's pp_paymob_paymob)", () => {
    expect(PaymobProviderService.identifier).toBe("paymob");
  });

  describe("starting a session", () => {
    it("keeps only the attempt's data (D29), never calling Paymob", async () => {
      const answer = await provider().initiatePayment({
        amount: 69_500,
        currency_code: "egp",
        data: { session_id: "payses_1", ...attempt, billing: { email: "mona@example.com" } },
      });
      expect(answer).toEqual({ id: "payses_1", data: attempt, status: "pending" });
      expect(await calls()).toEqual([]);
    });

    it("starts empty until the hold workflow writes the attempt", async () => {
      expect(
        await provider().initiatePayment({
          amount: 69_500,
          currency_code: "egp",
          data: { session_id: "payses_2" },
        }),
      ).toEqual({ id: "payses_2", data: {}, status: "pending" });
    });

    it("keeps a paid attempt's transaction, way, card digits and date", async () => {
      const answer = await provider().initiatePayment({
        amount: 69_500,
        currency_code: "egp",
        data: { session_id: "payses_3", ...paid },
      });
      expect(answer.data).toEqual(paid);
    });

    it("keeps the attempt's data when updated, dropping anything else", async () => {
      expect(
        await provider().updatePayment({
          amount: 69_500,
          currency_code: "egp",
          data: { ...attempt, note: "x" },
        }),
      ).toEqual({ data: attempt });
    });
  });

  describe("authorizing", () => {
    it("is captured only once Paymob's transaction is on the session", async () => {
      expect(await provider().authorizePayment({ data: paid })).toEqual({
        status: "captured",
        data: paid,
      });
      expect(await provider().getPaymentStatus({ data: paid })).toEqual({
        status: "captured",
        data: paid,
      });
    });

    it("is pending otherwise, never asking Paymob", async () => {
      expect(await provider().authorizePayment({ data: attempt })).toEqual({
        status: "pending",
        data: attempt,
      });
      expect(await provider().authorizePayment({})).toEqual({ status: "pending", data: {} });
      expect(await provider().getPaymentStatus({ data: attempt })).toEqual({
        status: "pending",
        data: attempt,
      });
      expect(
        await provider().authorizePayment({ data: { ...attempt, transaction_id: "9001" } }),
      ).toEqual({ status: "pending", data: attempt });
      expect(await calls()).toEqual([]);
    });
  });

  describe("what changes nothing at Paymob", () => {
    it("captures, cancels, deletes and reads back the data as it is", async () => {
      const p = provider();
      expect(await p.capturePayment({ data: paid })).toEqual({ data: paid });
      expect(await p.cancelPayment({ data: attempt })).toEqual({ data: attempt });
      expect(await p.deletePayment({ data: attempt })).toEqual({ data: attempt });
      expect(await p.retrievePayment({ data: paid })).toEqual({ data: paid });
      for (const nothing of [
        p.capturePayment({}),
        p.cancelPayment({}),
        p.deletePayment({}),
        p.retrievePayment({}),
      ]) {
        expect(await nothing).toEqual({ data: {} });
      }
      expect(await calls()).toEqual([]);
    });

    it("does nothing with Medusa's own webhook route", async () => {
      // Medusa calls it, as any provider, with the webhook's payload.
      const asMedusaCallsIt: IPaymentProvider = provider();
      expect(
        await asMedusaCallsIt.getWebhookActionAndData({ data: {}, rawData: "", headers: {} }),
      ).toEqual({ action: "not_supported" });
    });
  });

  describe("refunds", () => {
    it("refunds through Paymob in whole pounds and keeps the data", async () => {
      const transaction = await paidTransaction();
      const data = { ...paid, transaction_id: transaction };
      expect(await provider().refundPayment({ data, amount: 25_547 })).toEqual({ data });
      expect(await standIn("/__test/refunds")).toEqual([
        { transaction_id: transaction, amount_cents: 2_554_700, result: "succeeded" },
      ]);
    });

    it("keeps the data while Paymob is still working on it", async () => {
      const transaction = await paidTransaction();
      await fetch(`${base}/__test/settings`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ outage: true }),
      });
      const data = { ...paid, transaction_id: transaction };
      expect(await provider().refundPayment({ data, amount: 1_000 })).toEqual({ data });
    });

    it("fails with Paymob's reason when it refuses, so Medusa marks the refund failed", async () => {
      const transaction = await paidTransaction();
      await fetch(`${base}/__test/settings`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ refunds: "refuse", refuseMessage: "Refund declined by the bank" }),
      });
      await expect(
        provider().refundPayment({ data: { ...paid, transaction_id: transaction }, amount: 500 }),
      ).rejects.toThrow("Paymob refused the refund: Refund declined by the bank");
    });

    it("refuses without a Paymob transaction, a whole amount from 1, or Paymob's settings", async () => {
      await expect(provider().refundPayment({ data: attempt, amount: 500 })).rejects.toThrow(
        "This payment has no Paymob transaction to refund",
      );
      await expect(provider().refundPayment({ data: paid, amount: 10.5 })).rejects.toThrow(
        "A refund must be a whole number of pounds from 1 (got 10.5)",
      );
      await expect(provider().refundPayment({ data: paid, amount: 0 })).rejects.toThrow(
        "A refund must be a whole number of pounds from 1 (got 0)",
      );
      await expect(
        provider({ settings: null }).refundPayment({ data: paid, amount: 500 }),
      ).rejects.toThrow("Paying online is off: PAYMOB_SECRET_KEY is not set");
      expect(await standIn("/__test/refunds")).toEqual([]);
    });
  });
});

async function standIn(path: string): Promise<unknown> {
  return (await (await fetch(`${base}${path}`)).json()) as unknown;
}

/** Every call the stand-in got from outside its test routes. */
async function calls(): Promise<unknown> {
  return standIn("/__test/calls");
}
