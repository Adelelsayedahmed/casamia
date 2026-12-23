import { describe, expect, it } from "@jest/globals";
import { bagTotal, couponDiscount, lineTotal, pieces, shareDiscount, vatShown } from "../bag-money";

// The bag's money (feature 003, contracts/pricing.md "Amounts" 1 to 8, and examples 1 to 10 and
// 14). Money code: 100% coverage (constitution V).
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

describe("couponDiscount", () => {
  it("takes a percentage of the pieces, rounded to the pound (examples 3, 5, 8 and 9)", () => {
    expect(couponDiscount("percent", 10, 47_990)).toBe(4_799);
    expect(couponDiscount("percent", 10, 68_000 + 40_792)).toBe(10_879);
    // 8,158.4 rounds down; 4,799.50 rounds up.
    expect(couponDiscount("percent", 10, 81_584)).toBe(8_158);
    expect(couponDiscount("percent", 10, 47_995)).toBe(4_800);
    expect(couponDiscount("percent", 100, 47_990)).toBe(47_990);
    expect(couponDiscount("percent", 1, 49)).toBe(0);
  });

  it("takes a fixed amount, never more than the pieces (examples 6 and 7)", () => {
    expect(couponDiscount("amount", 500, 108_792)).toBe(500);
    expect(couponDiscount("amount", 50_000, 47_990)).toBe(47_990);
    expect(couponDiscount("amount", 500, 0)).toBe(0);
  });

  it("refuses a percentage that is not a whole number from 1 to 100", () => {
    for (const value of [0, 101, 10.5, -10]) {
      expect(() => couponDiscount("percent", value, 47_990)).toThrow(
        `The percentage must be a whole number from 1 to 100 (got ${String(value)})`,
      );
    }
  });

  it("refuses an amount that is not a whole number of pounds of at least 1", () => {
    for (const value of [0, 10.5, -500]) {
      expect(() => couponDiscount("amount", value, 47_990)).toThrow(
        `The amount must be a whole number of pounds, at least 1 (got ${String(value)})`,
      );
    }
  });

  it("refuses pieces that are negative or have piasters", () => {
    expect(() => couponDiscount("percent", 10, -1)).toThrow(
      "The pieces must be a whole number of pounds, not negative (got -1)",
    );
    expect(() => couponDiscount("amount", 500, 47_990.5)).toThrow(
      "The pieces must be a whole number of pounds, not negative (got 47990.5)",
    );
  });
});

describe("shareDiscount", () => {
  it("gives each line its share, the missing pound to the largest fraction (example 5)", () => {
    // 6,799.95 and 4,079.05, rounded down to 6,799 and 4,079: the sofa gets the missing pound.
    expect(shareDiscount(10_879, [68_000, 40_792])).toEqual([6_800, 4_079]);
  });

  it("shares a fixed amount the same way (example 6)", () => {
    // 312.52 and 187.48.
    expect(shareDiscount(500, [68_000, 40_792])).toEqual([313, 187]);
  });

  it("gives a line its whole total, never more (examples 7 and 8)", () => {
    expect(shareDiscount(47_990, [47_990])).toEqual([47_990]);
    expect(shareDiscount(8_158, [81_584])).toEqual([8_158]);
    expect(shareDiscount(30_000, [10_000, 20_000])).toEqual([10_000, 20_000]);
  });

  it("gives the missing pounds to the largest fractions, ties to the larger line", () => {
    // 1/3 each: the two missing pounds go to the larger lines first, the first of equals first.
    expect(shareDiscount(2, [100, 100, 100])).toEqual([1, 1, 0]);
    expect(shareDiscount(2, [100, 200, 300])).toEqual([0, 1, 1]);
    expect(shareDiscount(1, [300, 100, 200])).toEqual([1, 0, 0]);
    // 1.4 and 0.6: the smaller line has the larger fraction, so it gets the missing pound.
    expect(shareDiscount(2, [7, 3])).toEqual([1, 1]);
  });

  it("always adds up to the discount", () => {
    const lines = [68_000, 40_792, 1_200, 3_800, 99];
    for (const discount of [0, 1, 7, 4_799, 11_389, 113_891]) {
      const shares = shareDiscount(discount, lines);
      expect(shares.reduce((sum, share) => sum + share, 0)).toBe(discount);
      shares.forEach((share, at) => {
        expect(share).toBeLessThanOrEqual(lines[at] as number);
      });
    }
  });

  it("is nothing for no discount, and an empty list for an empty bag", () => {
    expect(shareDiscount(0, [68_000, 40_792])).toEqual([0, 0]);
    expect(shareDiscount(0, [])).toEqual([]);
  });

  it("refuses a discount larger than the lines, or one that is not whole pounds", () => {
    expect(() => shareDiscount(1, [])).toThrow(
      "The discount must not be more than the pieces (got 1 off 0)",
    );
    expect(() => shareDiscount(108_793, [68_000, 40_792])).toThrow(
      "The discount must not be more than the pieces (got 108793 off 108792)",
    );
    expect(() => shareDiscount(10.5, [68_000])).toThrow(
      "The discount must be a whole number of pounds, not negative (got 10.5)",
    );
  });
});

describe("the bag's amounts with a code (contracts/pricing.md examples)", () => {
  const amounts = (lines: number[], discount: number, deliveryFee = 0) => {
    const total = bagTotal({ pieces: pieces(lines), discount, deliveryFee });
    return { total, vat: vatShown(total) };
  };

  it("example 3: EGP 47,990 with 10% before a governorate", () => {
    expect(amounts([47_990], couponDiscount("percent", 10, 47_990))).toEqual({
      total: 43_191,
      vat: 5_304,
    });
  });

  it("example 5: the sofa and the sale armchair, 10%, to Alexandria", () => {
    expect(amounts([68_000, 40_792], 10_879, 1_500)).toEqual({ total: 99_413, vat: 12_209 });
  });

  it("example 6: EGP 500 off the same bag", () => {
    expect(amounts([68_000, 40_792], couponDiscount("amount", 500, 108_792), 1_500)).toEqual({
      total: 109_792,
      vat: 13_483,
    });
  });

  it("example 7: a code larger than the pieces leaves the fee", () => {
    expect(amounts([47_990], couponDiscount("amount", 50_000, 47_990), 1_500)).toEqual({
      total: 1_500,
      vat: 184,
    });
  });

  it("examples 8, 9 and 10", () => {
    expect(amounts([81_584], couponDiscount("percent", 10, 81_584))).toEqual({
      total: 73_426,
      vat: 9_017,
    });
    expect(amounts([47_995], couponDiscount("percent", 10, 47_995))).toEqual({
      total: 43_195,
      vat: 5_305,
    });
    // Below its minimum, the code takes off nothing.
    expect(amounts([47_990], 0)).toEqual({ total: 47_990, vat: 5_894 });
  });

  it("example 14: 10% off EGP 52,000 with the fee", () => {
    expect(amounts([52_000], couponDiscount("percent", 10, 52_000), 1_500)).toEqual({
      total: 48_300,
      vat: 5_932,
    });
  });
});
