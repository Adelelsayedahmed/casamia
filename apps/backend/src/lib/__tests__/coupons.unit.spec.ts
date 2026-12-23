import { describe, expect, it } from "@jest/globals";
import { type CodeFacts, codeRefusal, codeStatus } from "../coupons";

// Why a code cannot be used (feature 003, FR-031, contracts/store-api.md "coupon"), and its status
// on the back office's list (contracts/admin-api.md "Codes and offers").
const NOW = new Date("2027-01-04T10:00:00Z");

const code = (changes: Partial<CodeFacts> = {}): CodeFacts => ({
  code: "SHOWROOM10",
  kind: "percent",
  value: 10,
  endsAt: null,
  limit: null,
  used: 0,
  minOrder: null,
  offer: false,
  paused: false,
  ...changes,
});

describe("codeRefusal", () => {
  it("accepts a code that can be used", () => {
    expect(codeRefusal(code(), 47_990, NOW)).toBeNull();
    expect(codeRefusal(code({ endsAt: new Date("2027-01-31T22:00:00Z") }), 47_990, NOW)).toBeNull();
    expect(codeRefusal(code({ limit: 2, used: 1 }), 47_990, NOW)).toBeNull();
  });

  it("unknown: the shop has no such code", () => {
    expect(codeRefusal(undefined, 47_990, NOW)).toBe("unknown");
  });

  it("ended: its end has passed, to the moment", () => {
    expect(codeRefusal(code({ endsAt: NOW }), 47_990, NOW)).toBe("ended");
    expect(codeRefusal(code({ endsAt: new Date("2027-01-03T22:00:00Z") }), 47_990, NOW)).toBe(
      "ended",
    );
  });

  // Review of PR #34, finding 4: Medusa applies only promotions that are on.
  it("ended: turned off in Medusa's own Promotions page", () => {
    expect(codeRefusal(code({ paused: true }), 47_990, NOW)).toBe("ended");
    expect(codeStatus(code({ paused: true, limit: 1, used: 1 }), NOW)).toBe("ended");
  });

  it("used_up: placed orders reached its limit", () => {
    expect(codeRefusal(code({ limit: 1, used: 1 }), 47_990, NOW)).toBe("used_up");
  });

  it("below_minimum: the pieces are under its minimum (example 10)", () => {
    expect(codeRefusal(code({ minOrder: 50_000 }), 47_990, NOW)).toBe("below_minimum");
    expect(codeRefusal(code({ minOrder: 47_990 }), 47_990, NOW)).toBeNull();
  });

  it("an ended code is told before a used-up one, and both before the minimum", () => {
    const all = code({ endsAt: NOW, limit: 1, used: 1, minOrder: 50_000 });
    expect(codeRefusal(all, 47_990, NOW)).toBe("ended");
    expect(codeRefusal({ ...all, endsAt: null }, 47_990, NOW)).toBe("used_up");
  });

  it("an offer's code has no minimum of its own here: its conditions are the offer's", () => {
    expect(codeRefusal(code({ offer: true, minOrder: 50_000 }), 47_990, NOW)).toBeNull();
  });
});

describe("codeStatus", () => {
  it("is active, ended or used up", () => {
    expect(codeStatus(code(), NOW)).toBe("active");
    expect(codeStatus(code({ endsAt: NOW }), NOW)).toBe("ended");
    expect(codeStatus(code({ limit: 1, used: 1 }), NOW)).toBe("used_up");
    expect(codeStatus(code({ endsAt: NOW, limit: 1, used: 1 }), NOW)).toBe("ended");
  });
});
