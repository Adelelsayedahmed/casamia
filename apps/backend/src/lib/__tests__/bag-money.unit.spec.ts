import { describe, expect, it } from "@jest/globals";
import { bagTotal, lineTotal, pieces, vatShown } from "../bag-money";

// The bag's money (feature 003, contracts/pricing.md "Amounts" 1, 2, 7 and 8, and examples 1, 2
// and 4). The coupon and offer parts come with US5. Money code: 100% coverage (constitution V).
describe("lineTotal", () => {
  it("is the unit price times the quantity", () => {
    expect(lineTotal(68_000, 1)).toBe(68_000);
    expect(lineTotal(40_792, 2)).toBe(81_584);
    expect(lineTotal(83_658, 99)).toBe(8_282_142);
  });

  it("refuses a unit price that is negative or has piasters", () => {
    expect(() => lineTotal(-1, 1)).toThrow(
      "The unit price must be a whole number of pounds, not negative (got -1)",
    );
    expect(() => lineTotal(68_000.5, 1)).toThrow(
      "The unit price must be a whole number of pounds, not negative (got 68000.5)",
    );
  });

  it("refuses a line total too large to be exact (review finding 8)", () => {
    const largest = Number.MAX_SAFE_INTEGER;
    expect(lineTotal(Math.floor(largest / 99), 99)).toBe(Math.floor(largest / 99) * 99);
    expect(() => lineTotal(Math.floor(largest / 2) + 1, 2)).toThrow(
      "The line total is too large to work out exactly (got 9007199254740992)",
    );
  });

  it("refuses a quantity that is not a whole number from 1 to 99", () => {
    for (const quantity of [0, 100, 1.5, -1]) {
      expect(() => lineTotal(68_000, quantity)).toThrow(
        `The quantity must be a whole number from 1 to 99 (got ${String(quantity)})`,
      );
    }
  });
});

describe("pieces", () => {
  it("is the sum of the line totals", () => {
    expect(pieces([68_000, 40_792])).toBe(108_792);
    expect(pieces([83_658])).toBe(83_658);
  });

  it("is 0 for an empty bag", () => {
    expect(pieces([])).toBe(0);
  });

  it("refuses a sum too large to be exact (review finding 8)", () => {
    const largest = Number.MAX_SAFE_INTEGER;
    expect(pieces([largest - 1, 1])).toBe(largest);
    expect(() => pieces([largest, 1])).toThrow(
      "The pieces is too large to work out exactly (got 9007199254740992)",
    );
  });

  it("refuses a line total that is negative or has piasters", () => {
    expect(() => pieces([68_000, -5])).toThrow(
      "A line total must be a whole number of pounds, not negative (got -5)",
    );
    expect(() => pieces([0.5])).toThrow(
      "A line total must be a whole number of pounds, not negative (got 0.5)",
    );
  });
});

describe("bagTotal", () => {
  it("is the pieces plus the delivery fee once one is chosen (examples 1 and 2)", () => {
    expect(bagTotal({ pieces: 68_000, deliveryFee: 1_500 })).toBe(69_500);
    expect(bagTotal({ pieces: 83_658, deliveryFee: 1_500 })).toBe(85_158);
  });

  it("is the pieces alone before a governorate is chosen (example 4)", () => {
    expect(bagTotal({ pieces: 40_792 })).toBe(40_792);
  });

  it("takes off a discount from the pieces only", () => {
    expect(bagTotal({ pieces: 47_990, discount: 4_799 })).toBe(43_191);
    expect(bagTotal({ pieces: 47_990, discount: 47_990, deliveryFee: 1_500 })).toBe(1_500);
  });

  it("refuses amounts that are negative or have piasters", () => {
    expect(() => bagTotal({ pieces: -1 })).toThrow(
      "The pieces must be a whole number of pounds, not negative (got -1)",
    );
    expect(() => bagTotal({ pieces: 100, discount: 1.5 })).toThrow(
      "The discount must be a whole number of pounds, not negative (got 1.5)",
    );
    expect(() => bagTotal({ pieces: 100, deliveryFee: -1_500 })).toThrow(
      "The delivery fee must be a whole number of pounds, not negative (got -1500)",
    );
  });

  it("refuses a total too large to be exact (review finding 8)", () => {
    const largest = Number.MAX_SAFE_INTEGER;
    expect(bagTotal({ pieces: largest - 1_500, deliveryFee: 1_500 })).toBe(largest);
    expect(() => bagTotal({ pieces: largest, deliveryFee: 1 })).toThrow(
      "The total is too large to work out exactly (got 9007199254740992)",
    );
  });

  it("refuses a discount larger than the pieces", () => {
    expect(() => bagTotal({ pieces: 100, discount: 101 })).toThrow(
      "The discount must not be more than the pieces (got 101 off 100)",
    );
  });
});

describe("vatShown", () => {
  it("is round(total × 14 / 114) (examples 1, 2 and 4)", () => {
    expect(vatShown(69_500)).toBe(8_535); // 8,535.09
    expect(vatShown(85_158)).toBe(10_458); // 10,458.00
    expect(vatShown(40_792)).toBe(5_010); // 5,009.54
  });

  it("is 0 for an empty bag", () => {
    expect(vatShown(0)).toBe(0);
  });

  it("refuses a total that is negative or has piasters", () => {
    expect(() => vatShown(-1)).toThrow(
      "The total must be a whole number of pounds, not negative (got -1)",
    );
    expect(() => vatShown(100.25)).toThrow(
      "The total must be a whole number of pounds, not negative (got 100.25)",
    );
  });
});
