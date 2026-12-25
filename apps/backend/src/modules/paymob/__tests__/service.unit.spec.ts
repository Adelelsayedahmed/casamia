import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { IPaymentProvider } from "@medusajs/framework/types";
import { REFUND_KEY } from "../refund-key";
import PaymobProviderService from "../service";

// T011: the `paymob` payment provider (research R1, data-model.md D29). It records an attempt's
// data on Medusa's payment session and payment; it never calls Paymob (checked after each test), so
// nothing can talk it into "paid". The attempt itself is made at Paymob by the hold workflow
// (research R2), so the shopper's details never sit in the session.
const provider = () => new PaymobProviderService({});

let paymob: jest.SpiedFunction<typeof fetch>;
beforeEach(() => {
  paymob = jest.spyOn(globalThis, "fetch");
});
afterEach(() => {
  expect(paymob).not.toHaveBeenCalled();
  paymob.mockRestore();
});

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
    it("records one the shop's own flow made, its money already back", async () => {
      const context = { idempotency_key: `${REFUND_KEY}oref_1:pay_1` };
      expect(await provider().refundPayment({ data: paid, amount: 25_547, context })).toEqual({
        data: paid,
      });
      expect(await provider().refundPayment({ amount: 25_547, context })).toEqual({ data: {} });
    });

    it("refuses one Medusa starts by itself (FR-021)", async () => {
      for (const context of [undefined, {}, { idempotency_key: "ref_01" }]) {
        await expect(
          provider().refundPayment({ data: paid, amount: 25_547, context }),
        ).rejects.toThrow("A payment made online is refunded on the order's “Casamia order” panel");
      }
    });
  });
});
