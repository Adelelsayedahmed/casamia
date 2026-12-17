import { describe, expect, it } from "@jest/globals";
import { priceCustomSize, type Rule, type Size, type StandardSize } from "../pricing";

// T075, contracts/pricing.md: every worked example, each rule and each refusal.
const SOFA: Rule = {
  measure: "volume",
  priceMethod: "straight_line",
  lengthCm: { min: 130, max: 320 },
  widthCm: { min: 75, max: 120 },
  heightCm: { min: 65, max: 100 },
};
const MATTRESS: Rule = {
  measure: "area",
  priceMethod: "next_size_up",
  lengthCm: { min: 70, max: 300 },
  widthCm: { min: 70, max: 300 },
  heightCm: null,
};

const sofa = (lengthCm: number, widthCm = 95, heightCm = 80): Size => ({
  lengthCm,
  widthCm,
  heightCm,
});
const mattress = (widthCm: number, lengthCm: number): Size => ({
  widthCm,
  lengthCm,
  heightCm: null,
});
const at = (size: Size, priceEgp: number): StandardSize => ({ ...size, priceEgp });
const priced = (amountEgp: number) => ({ status: "priced", amountEgp });
const outside = { status: "outside_limits" };

const TWO_SOFAS = [at(sofa(220), 68_000), at(sofa(260), 80_000)];
const ONE_SOFA = [at(sofa(220), 68_000)];
const MATTRESSES = [
  at(mattress(120, 200), 15_000),
  at(mattress(150, 190), 17_500),
  at(mattress(160, 200), 20_000),
  at(mattress(180, 200), 24_000),
];

describe("the worked examples (SC-002)", () => {
  it.each([
    ["between two sofas", TWO_SOFAS, sofa(240), 74_000],
    ["bigger than the only sofa", ONE_SOFA, sofa(242), 74_800],
    ["bigger on every side", ONE_SOFA, sofa(242, 100, 85), 83_658], // 83,657.89
    ["in velvet", [at(sofa(220), 75_000), at(sofa(260), 87_500)], sofa(240), 81_250],
    ["smaller keeps the smallest's price", ONE_SOFA, sofa(200), 68_000],
    [
      "from a standard size with a fraction",
      [at(sofa(220.5), 68_000), at(sofa(260), 80_000)],
      sofa(240),
      73_924, // 73,924.05
    ],
  ])("sofa: %s", (_, standard, size, amount) => {
    expect(priceCustomSize(SOFA, standard, size)).toEqual(priced(amount));
  });

  it.each([
    ["170 × 200, the next size up", MATTRESSES, mattress(170, 200), 24_000],
    ["200 × 210, bigger than the biggest", MATTRESSES, mattress(200, 210), 28_000],
    ["130 × 195, next up by area", MATTRESSES, mattress(130, 195), 17_500],
  ])("mattress: %s", (_, standard, size, amount) => {
    expect(priceCustomSize(MATTRESS, standard, size)).toEqual(priced(amount));
  });
});

describe("the limits, both included (rule 1)", () => {
  it.each([
    [SOFA, TWO_SOFAS, sofa(129)],
    [SOFA, TWO_SOFAS, sofa(321)],
    [SOFA, TWO_SOFAS, sofa(240, 74)],
    [SOFA, TWO_SOFAS, sofa(240, 95, 101)],
    [MATTRESS, MATTRESSES, mattress(69, 200)],
    [MATTRESS, MATTRESSES, mattress(301, 200)],
    [MATTRESS, MATTRESSES, mattress(160, 0)],
    [MATTRESS, MATTRESSES, mattress(160, -200)],
  ])("%# has no price outside them", (rule, standard, size) => {
    expect(priceCustomSize(rule, standard, size)).toEqual(outside);
  });

  it.each([
    [SOFA, TWO_SOFAS, sofa(130, 75, 65)],
    [SOFA, TWO_SOFAS, sofa(320, 120, 100)],
    [MATTRESS, MATTRESSES, mattress(70, 300)],
    [MATTRESS, MATTRESSES, mattress(300, 70)],
  ])("%# has a price on them", (rule, standard, size) => {
    expect(priceCustomSize(rule, standard, size)).toMatchObject({ status: "priced" });
  });
});

describe("the price between the standard sizes (rules 3 to 7)", () => {
  it.each([SOFA, { ...SOFA, priceMethod: "next_size_up" as const }])(
    "is a standard size's own price at that size (%#)",
    (rule) => {
      expect(priceCustomSize(rule, TWO_SOFAS, sofa(220))).toEqual(priced(68_000));
      expect(priceCustomSize(rule, TWO_SOFAS, sofa(260))).toEqual(priced(80_000));
    },
  );

  it("takes the standard sizes in any order, whichever way the price goes", () => {
    const down = [at(sofa(260), 60_000), at(sofa(300), 90_000), at(sofa(220), 68_000)];
    expect(priceCustomSize(SOFA, down, sofa(240))).toEqual(priced(64_000));
    expect(priceCustomSize(SOFA, down, sofa(280))).toEqual(priced(75_000));
  });

  it("mixes the two: a rule by volume at the next size up, one by area in a straight line", () => {
    expect(priceCustomSize({ ...SOFA, priceMethod: "next_size_up" }, TWO_SOFAS, sofa(221))).toEqual(
      priced(80_000),
    );
    expect(
      priceCustomSize(
        { ...MATTRESS, priceMethod: "straight_line" },
        MATTRESSES,
        mattress(170, 200),
      ),
    ).toEqual(priced(22_000));
  });

  it("rounds once, half up", () => {
    const standard = [at(mattress(100, 100), 10_001)];
    // 10,001 × 1.5 = 15,001.5
    expect(priceCustomSize(MATTRESS, standard, mattress(100, 150))).toEqual(priced(15_002));
  });

  it("counts two standard sizes of one area at the lower price", () => {
    const turned = [at(mattress(200, 160), 21_000), at(mattress(160, 200), 20_000)];
    expect(priceCustomSize(MATTRESS, turned, mattress(160, 200))).toEqual(priced(20_000));
    expect(priceCustomSize(MATTRESS, [...turned].reverse(), mattress(100, 100))).toEqual(
      priced(20_000),
    );
  });

  it("keeps fractions exact, with any number of decimals", () => {
    const standard = [at(sofa(220.25, 95.5, 80), 68_000), at(sofa(260, 95.5, 80.125), 80_000)];
    // 68,000 + 12,000 × (1,824,000 − 1,682,710) ÷ (1,989,503.75 − 1,682,710) = 73,526.45
    expect(priceCustomSize(SOFA, standard, sofa(240, 95, 80))).toEqual(priced(73_526));
  });
});

describe("what it refuses", () => {
  it.each([
    ["a side that is not whole", SOFA, ONE_SOFA, sofa(240.5)],
    ["a missing height for a rule by volume", SOFA, ONE_SOFA, mattress(95, 240)],
    ["a rule by volume without height limits", { ...SOFA, heightCm: null }, ONE_SOFA, sofa(240)],
  ])("%s", (_, rule, standard, size) => {
    expect(() => priceCustomSize(rule, standard, size)).toThrow("A custom size is in whole cm");
  });

  it.each([[0], [-95], [Number.NaN], [1e-7], [null]])(
    "a standard size with a side of %p",
    (width) => {
      const standard = [{ ...at(sofa(220), 68_000), widthCm: width as number }];
      expect(() => priceCustomSize(SOFA, standard, sofa(240))).toThrow(
        "A side must be a number of cm above zero",
      );
    },
  );

  it("having no standard size", () => {
    expect(() => priceCustomSize(SOFA, [], sofa(240))).toThrow("No standard size to price from");
  });

  it("a price with piasters", () => {
    expect(() => priceCustomSize(SOFA, [at(sofa(220), 68_000.5)], sofa(200))).toThrow(RangeError);
  });
});
