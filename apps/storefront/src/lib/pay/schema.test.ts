import { describe, expect, it } from "vitest";
import { testPayPage } from "@/test/order";
import { payPageSchema, requestStateSchema } from "./schema";

// T071 (feature 004, contracts/store-api.md "Payment requests"): the pay page's answers, checked.
describe("payPageSchema", () => {
  it("takes the contract's page, in each status", () => {
    for (const status of ["waiting", "paid", "ended", "replaced"] as const) {
      expect(payPageSchema.parse(testPayPage({ status }))).toEqual(testPayPage({ status }));
    }
  });

  it.each([
    ["half pounds", { amount: 25_547.5 }],
    ["less than nothing left", { rest: -1 }],
    ["a day that isn't one", { until: "1 January" }],
    ["an unknown way", { ways: ["cheque"] }],
    ["an unknown status", { status: "open" }],
  ])("refuses %s", (_, change) => {
    expect(payPageSchema.safeParse({ ...testPayPage(), ...change }).success).toBe(false);
  });
});

describe("requestStateSchema", () => {
  it("takes the four states only", () => {
    for (const state of ["paid", "pending", "failed", "none"]) {
      expect(requestStateSchema.parse({ state })).toEqual({ state });
    }
    expect(requestStateSchema.safeParse({ state: "placed" }).success).toBe(false);
  });
});
