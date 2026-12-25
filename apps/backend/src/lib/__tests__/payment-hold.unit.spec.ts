import { describe, expect, it } from "@jest/globals";
import { HOLD_MS, holdOf, startedAt, stillOpen } from "../payment-hold";

// The bag's hold while it is paid (data-model.md D33).
const hold = {
  session_id: "payses_1",
  amount: 69_500,
  until: "2026-12-24T12:30:00.000Z",
  locale: "ar",
};

describe("holdOf", () => {
  it("reads the hold", () => {
    expect(holdOf({ code: "X", payment_hold: hold })).toEqual(hold);
    expect(holdOf({ payment_hold: { ...hold, locale: "en" } })?.locale).toBe("en");
  });

  it("is nothing when there is none or it is not one", () => {
    expect(holdOf(null)).toBeNull();
    expect(holdOf(undefined)).toBeNull();
    expect(holdOf({})).toBeNull();
    expect(holdOf({ payment_hold: [hold] })).toBeNull();
    for (const [field, value] of [
      ["session_id", 1],
      ["amount", 695.5],
      ["until", 5],
      ["until", "soon"],
      ["locale", "fr"],
    ] as const) {
      expect(holdOf({ payment_hold: { ...hold, [field]: value } })).toBeNull();
    }
  });
});

describe("the hold's times", () => {
  it("started 30 minutes before its end, and is open until then", () => {
    const read = holdOf({ payment_hold: hold });
    if (read === null) throw new Error("no hold");
    expect(startedAt(read)).toBe(Date.parse(hold.until) - HOLD_MS);
    expect(stillOpen(read, Date.parse(hold.until) - 1)).toBe(true);
    expect(stillOpen(read, Date.parse(hold.until))).toBe(false);
    expect(stillOpen({ ...read, until: new Date(Date.now() + 60_000).toISOString() })).toBe(true);
  });
});
