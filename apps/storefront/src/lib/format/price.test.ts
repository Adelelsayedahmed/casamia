import { describe, expect, it } from "vitest";
import { formatPrice } from "./price.ts";

// FR-019: "EGP 48,000" in English, "48,000 ج.م" in Arabic. Money code: 100% coverage.
describe("formatPrice", () => {
  it.each([
    [48_000, "EGP 48,000", "48,000 ج.م"],
    [0, "EGP 0", "0 ج.م"],
    [6_800, "EGP 6,800", "6,800 ج.م"],
    [999, "EGP 999", "999 ج.م"],
    [1_250_000, "EGP 1,250,000", "1,250,000 ج.م"],
    [12_345_678_901, "EGP 12,345,678,901", "12,345,678,901 ج.م"],
  ])("formats %i pounds", (amount, en, ar) => {
    expect(formatPrice(amount, "en")).toBe(en);
    expect(formatPrice(amount, "ar")).toBe(ar);
  });

  it.each([48_000.5, 0.01, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects %d: prices are whole pounds",
    (amount) => {
      expect(() => formatPrice(amount, "en")).toThrow(RangeError);
    },
  );

  it("rejects a negative price", () => {
    expect(() => formatPrice(-1, "ar")).toThrow(RangeError);
  });

  it("rejects an amount too large to be exact", () => {
    expect(() => formatPrice(Number.MAX_SAFE_INTEGER + 1, "en")).toThrow(RangeError);
  });
});
