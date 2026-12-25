import { describe, expect, it } from "@jest/globals";
import { attemptOf, isPaid } from "../attempt";

// An attempt as its payment session keeps it (data-model.md D29): only these fields, read safely.
const attempt = {
  intention_id: "pi_test_1",
  intention_order_id: 5001,
  client_secret: "csk_test_1",
  expires_at: "2026-12-24T12:30:00.000Z",
};
const paid = {
  ...attempt,
  transaction_id: 9001,
  method: "wallet",
  card_last4: "",
  paid_at: "2026-12-24T12:05:00.000Z",
};

describe("attemptOf", () => {
  it("reads an attempt, and a paid one with its transaction, way, card digits and date", () => {
    expect(attemptOf(attempt)).toEqual(attempt);
    expect(attemptOf(paid)).toEqual(paid);
    expect(isPaid(attemptOf(paid))).toBe(true);
    expect(isPaid(attemptOf(attempt))).toBe(false);
    expect(isPaid(null)).toBe(false);
  });

  it("keeps nothing else that was in the data", () => {
    expect(attemptOf({ ...paid, session_id: "payses_1", billing: { email: "m@x.eg" } })).toEqual(
      paid,
    );
  });

  it("is no attempt without each of its four fields, well formed", () => {
    expect(attemptOf(null)).toBeNull();
    expect(attemptOf([attempt])).toBeNull();
    expect(attemptOf("pi_test_1")).toBeNull();
    for (const field of Object.keys(attempt)) {
      expect(attemptOf({ ...attempt, [field]: undefined })).toBeNull();
    }
    expect(attemptOf({ ...attempt, intention_id: "" })).toBeNull();
    expect(attemptOf({ ...attempt, intention_order_id: "5001" })).toBeNull();
    expect(attemptOf({ ...attempt, intention_order_id: 50.5 })).toBeNull();
    expect(attemptOf({ ...attempt, client_secret: 7 })).toBeNull();
    expect(attemptOf({ ...attempt, expires_at: "" })).toBeNull();
  });

  it("is not paid while any paid field is missing or wrong", () => {
    for (const field of ["transaction_id", "method", "card_last4", "paid_at"]) {
      expect(attemptOf({ ...paid, [field]: undefined })).toEqual(attempt);
    }
    expect(attemptOf({ ...paid, transaction_id: "9001" })).toEqual(attempt);
    expect(attemptOf({ ...paid, method: "cash" })).toEqual(attempt);
    expect(attemptOf({ ...paid, method: 1 })).toEqual(attempt);
    expect(attemptOf({ ...paid, card_last4: 4242 })).toEqual(attempt);
    expect(attemptOf({ ...paid, paid_at: "" })).toEqual(attempt);
  });
});
