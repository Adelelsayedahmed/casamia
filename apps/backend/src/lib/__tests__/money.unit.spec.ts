import { describe, expect, it } from "@jest/globals";
import { percentOff, piasterAmounts, roundFraction } from "../money";

// contracts/pricing.md "Rounding" (rule 7) and "Percentage sales", research R5 and R7. Money code:
// 100% coverage (constitution V).
describe("roundFraction", () => {
  it("rounds once to the nearest whole pound, half up", () => {
    expect(roundFraction(8_365_789n, 100n)).toBe(83_658); // 83,657.89
    expect(roundFraction(4_079_150n, 100n)).toBe(40_792); // 40,791.50
    expect(roundFraction(4_079_149n, 100n)).toBe(40_791); // 40,791.49
    expect(roundFraction(7_400_000n, 100n)).toBe(74_000); // exact
    expect(roundFraction(1n, 2n)).toBe(1);
    expect(roundFraction(1n, 3n)).toBe(0);
    expect(roundFraction(0n, 7n)).toBe(0);
  });

  it("takes whole numbers as well as BigInt", () => {
    expect(roundFraction(4_079_150, 100)).toBe(40_792);
  });

  it("stays exact past the range of ordinary numbers", () => {
    // 2^60 + 1 is not exact as a number; as BigInt the half is still found.
    expect(roundFraction(2n ** 60n + 1n, 2n ** 60n * 2n)).toBe(1);
  });

  it("refuses a zero or negative denominator", () => {
    expect(() => roundFraction(1n, 0n)).toThrow("The denominator must be above zero (got 0)");
    expect(() => roundFraction(1n, -2n)).toThrow("The denominator must be above zero (got -2)");
  });

  it("refuses a negative numerator", () => {
    expect(() => roundFraction(-1n, 2n)).toThrow("The numerator must not be negative (got -1)");
  });

  it("refuses numbers that are not whole", () => {
    expect(() => roundFraction(1.5, 2)).toThrow("The numerator must be a whole number (got 1.5)");
    expect(() => roundFraction(1, 0.5)).toThrow("The denominator must be a whole number (got 0.5)");
    expect(() => roundFraction(Number.NaN, 1)).toThrow(
      "The numerator must be a whole number (got NaN)",
    );
    expect(() => roundFraction(2 ** 60, 1)).toThrow(
      `The numerator must be a whole number (got ${String(2 ** 60)})`,
    );
  });

  it("refuses a result too large to be a price", () => {
    expect(() => roundFraction(2n ** 60n, 1n)).toThrow(
      `The result is too large (got ${String(2n ** 60n)})`,
    );
  });
});

describe("percentOff", () => {
  it("takes the percentage off and rounds to the pound, half up", () => {
    expect(percentOff(47_990, 15)).toBe(40_792); // 40,791.50
    expect(percentOff(68_000, 10)).toBe(61_200);
    expect(percentOff(999, 1)).toBe(989); // 989.01
    expect(percentOff(1_000, 90)).toBe(100);
    expect(percentOff(0, 50)).toBe(0);
  });

  it("refuses a percentage outside 1 to 90 or not whole", () => {
    expect(() => percentOff(47_990, 0)).toThrow(
      "The percentage must be a whole number from 1 to 90 (got 0)",
    );
    expect(() => percentOff(47_990, 91)).toThrow(
      "The percentage must be a whole number from 1 to 90 (got 91)",
    );
    expect(() => percentOff(47_990, 12.5)).toThrow(
      "The percentage must be a whole number from 1 to 90 (got 12.5)",
    );
  });

  it("refuses a price that is not whole pounds", () => {
    expect(() => percentOff(47_990.5, 15)).toThrow(
      "The price must be a whole number of pounds (got 47990.5)",
    );
    expect(() => percentOff(-1, 15)).toThrow("The price must be a whole number of pounds (got -1)");
  });
});

describe("piasterAmounts", () => {
  it("finds none in a product with whole prices", () => {
    const product = {
      title: "Nile sofa",
      options: [{ title: "Size", values: ["220 cm"] }],
      variants: [
        {
          title: "220 cm",
          length: 220.5,
          prices: [
            { currency_code: "egp", amount: 68_000 },
            { currency_code: "EGP", amount: 70_000, rules: { region_id: "reg_1" } },
          ],
        },
      ],
    };
    expect(piasterAmounts(product)).toEqual([]);
  });

  it("lists every EGP amount with piasters, nested prices included", () => {
    const batch = {
      create: [
        {
          title: "Nile sofa",
          variants: [{ prices: [{ currency_code: "egp", amount: 68_000.5 }] }],
        },
      ],
      update: [{ id: "variant_1", prices: [{ id: "price_1", amount: 1.25 }] }],
    };
    expect(piasterAmounts(batch)).toEqual([68_000.5, 1.25]);
  });

  it("checks a variant body and a price list body", () => {
    expect(piasterAmounts({ prices: [{ currency_code: "egp", amount: 99.99 }] })).toEqual([99.99]);
    const priceList = {
      title: "Winter sale",
      type: "sale",
      prices: [
        { currency_code: "egp", amount: 40_792, variant_id: "variant_1" },
        { currency_code: "egp", amount: 40_791.5, variant_id: "variant_2" },
      ],
    };
    expect(piasterAmounts(priceList)).toEqual([40_791.5]);
  });

  it("leaves other currencies and anything that is not a number alone", () => {
    expect(
      piasterAmounts({
        prices: [
          { currency_code: "usd", amount: 10.5 },
          { currency_code: "egp", amount: "10.5" },
          { currency_code: "egp" },
        ],
        metadata: null,
        tags: ["a", 1.5],
      }),
    ).toEqual([]);
    expect(piasterAmounts(undefined)).toEqual([]);
    expect(piasterAmounts("68000.50")).toEqual([]);
  });
});
