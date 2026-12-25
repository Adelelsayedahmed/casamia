import { describe, expect, it } from "@jest/globals";
import type { PaymobTransaction } from "../client";
import type { PaymobSettings } from "../settings";
import { lastFour, matches, outcomeOf, paidAttempt, transactionOf } from "../transaction";
import fixture from "./fixtures/stand-in-notice.json";

// A transaction coming in (contracts/paymob.md steps 2 and 3): read, matched, understood.
const notice = fixture.notice.obj as unknown as PaymobTransaction;
const attempt = {
  intention_id: "pi_test_1",
  intention_order_id: notice.order.id,
  client_secret: "csk_test_1",
  expires_at: "2026-12-24T12:30:00.000Z",
};
const session = { id: notice.order.merchant_order_id, amount: 69_500, attempt };
const settings: PaymobSettings = {
  baseUrl: "http://localhost:8031",
  secretKey: "sk",
  publicKey: "pk",
  hmacSecret: "h",
  apiKey: "ak",
  integrations: [
    { method: "card", id: 1001 },
    { method: "wallet", id: 1003 },
  ],
};

describe("transactionOf", () => {
  it("reads a transaction as Paymob sends it", () => {
    expect(transactionOf(notice)).toBe(notice);
    expect(
      transactionOf({ ...notice, source_data: { pan: null, sub_type: null, type: null } }),
    ).not.toBeNull();
  });

  it("is nothing when a field Casamia reads is missing or of another kind", () => {
    expect(transactionOf(null)).toBeNull();
    expect(transactionOf([notice])).toBeNull();
    for (const [field, value] of [
      ["id", "1"],
      ["success", "true"],
      ["pending", 0],
      ["amount_cents", 695.5],
      ["currency", 818],
      ["integration_id", null],
      ["has_parent_transaction", undefined],
      ["is_refunded", "no"],
      ["order", "5001"],
      ["source_data", null],
    ] as const) {
      expect(transactionOf({ ...notice, [field]: value })).toBeNull();
    }
    expect(transactionOf({ ...notice, order: { ...notice.order, id: "5001" } })).toBeNull();
    expect(
      transactionOf({ ...notice, order: { ...notice.order, merchant_order_id: 1 } }),
    ).toBeNull();
    for (const key of ["pan", "sub_type", "type"]) {
      expect(
        transactionOf({ ...notice, source_data: { ...notice.source_data, [key]: 4242 } }),
      ).toBeNull();
    }
  });
});

describe("outcomeOf", () => {
  it("paid, declined, pending, or a refund", () => {
    expect(outcomeOf(notice)).toBe("paid");
    expect(outcomeOf({ ...notice, success: false })).toBe("declined");
    expect(outcomeOf({ ...notice, success: false, pending: true })).toBe("pending");
    expect(outcomeOf({ ...notice, has_parent_transaction: true })).toBe("refund");
    expect(outcomeOf({ ...notice, is_refunded: true })).toBe("refund");
  });
});

describe("matches", () => {
  it("only the attempt's session, Paymob order, pounds and EGP", () => {
    expect(matches(notice, session)).toBe(true);
    expect(matches(notice, { ...session, id: "payses_other" })).toBe(false);
    expect(
      matches({ ...notice, order: { ...notice.order, id: notice.order.id + 1 } }, session),
    ).toBe(false);
    expect(matches({ ...notice, currency: "USD" }, session)).toBe(false);
    expect(matches({ ...notice, amount_cents: 6_950_100 }, session)).toBe(false);
    // Money example 20: 69,500 sent as if it were piasters is 695 pounds, not 69,500.
    expect(matches({ ...notice, amount_cents: 69_500 }, session)).toBe(false);
    expect(matches({ ...notice, amount_cents: 6_950_050 }, session)).toBe(false);
  });
});

describe("paidAttempt", () => {
  const at = new Date("2026-12-24T12:05:00.000Z");

  it("writes the transaction, the way, the card's last four digits and the date", () => {
    expect(paidAttempt(attempt, notice, settings, at)).toEqual({
      ...attempt,
      transaction_id: notice.id,
      method: "card",
      card_last4: "4242",
      paid_at: "2026-12-24T12:05:00.000Z",
    });
  });

  it("keeps no digits for another way", () => {
    const wallet = {
      ...notice,
      integration_id: 1003,
      source_data: { pan: "01010101010", sub_type: "wallet", type: "wallet" },
    };
    expect(paidAttempt(attempt, wallet, settings, at)).toMatchObject({
      method: "wallet",
      card_last4: "",
    });
  });
});

describe("lastFour", () => {
  it("the last four digits of a masked number, or nothing", () => {
    expect(lastFour("xxxx-xxxx-xxxx-1234")).toBe("1234");
    expect(lastFour("4242")).toBe("4242");
    expect(lastFour("12")).toBe("");
    expect(lastFour(null)).toBe("");
  });
});
