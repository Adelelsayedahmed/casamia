// The price of a custom size (contracts/pricing.md, research R7). Nothing else works one out. All
// in whole numbers: standard sizes with fractions (220.5 cm) are scaled by one power of ten
// first, and the result is one fraction, rounded once, half up. Money code: 100% coverage.
import { roundFraction } from "../../lib/money";
import type { Measure, PriceMethod } from "./models/custom-size-rule";

export interface Limits {
  min: number;
  max: number;
}

export interface Rule {
  measure: Measure;
  priceMethod: PriceMethod;
  lengthCm: Limits;
  widthCm: Limits;
  /** Null for area rules. */
  heightCm: Limits | null;
}

export interface Size {
  lengthCm: number;
  widthCm: number;
  heightCm: number | null;
}

export interface StandardSize extends Size {
  /** The current price, the sale price while a sale is on; whole pounds, VAT included. */
  priceEgp: number;
}

export type CustomPrice =
  | { status: "priced"; amountEgp: number }
  /** Show no price, offer WhatsApp. */
  | { status: "outside_limits" };

type Side = keyof Size;

/** The sides a rule uses. */
export const sidesOf = (measure: Measure): readonly Side[] =>
  measure === "area" ? ["widthCm", "lengthCm"] : ["lengthCm", "widthCm", "heightCm"];

/** A side in cm as its digits and how many of them are decimals: 220.5 is 2205 with one. */
function digitsOf(value: number | null): { digits: bigint; decimals: number } {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (match === null || value === 0) {
    throw new RangeError(`A side must be a number of cm above zero (got ${String(value)})`);
  }
  const [, whole, fraction = ""] = match;
  return { digits: BigInt(`${whole as string}${fraction}`), decimals: fraction.length };
}

/**
 * The size (area or volume) of each, in whole numbers on one scale, so they compare and divide
 * exactly.
 */
export function measured(sizes: readonly Size[], measure: Measure): bigint[] {
  const sides = sidesOf(measure);
  const parts = sizes.map((size) => sides.map((side) => digitsOf(size[side])));
  const decimals = Math.max(...parts.flat().map((part) => part.decimals));
  return parts.map((size) =>
    size.reduce((total, part) => total * part.digits * 10n ** BigInt(decimals - part.decimals), 1n),
  );
}

/** Whether every side the rule uses is within its limits, both included (pricing.md rule 1). */
function withinLimits(rule: Rule, size: Size): boolean {
  return sidesOf(rule.measure).every((side) => {
    const value = size[side];
    const limits = rule[side];
    if (limits === null || !Number.isSafeInteger(value)) {
      throw new RangeError(`A custom size is in whole cm (got ${side} ${String(value)})`);
    }
    return (value as number) >= limits.min && (value as number) <= limits.max;
  });
}

/**
 * The price of `size` from the product's standard sizes (contracts/pricing.md, rules 1 to 7). The
 * caller passes only the standard sizes with the customer's other choices (rule 8). Two standard
 * sizes that measure the same count at the lower price.
 */
export function priceCustomSize(
  rule: Rule,
  standardSizes: readonly StandardSize[],
  size: Size,
): CustomPrice {
  if (!withinLimits(rule, size)) return { status: "outside_limits" };
  const [own, ...sizes] = measured([size, ...standardSizes], rule.measure) as [bigint, ...bigint[]];
  const steps = standardSizes
    .map(({ priceEgp }, i) => ({ size: sizes[i] as bigint, price: BigInt(priceEgp) }))
    .sort((a, b) => (a.size === b.size ? Number(a.price - b.price) : a.size < b.size ? -1 : 1));
  const biggest = steps.at(-1);
  if (biggest === undefined) throw new RangeError("No standard size to price from");

  const priced = (numerator: bigint, denominator: bigint): CustomPrice => ({
    status: "priced",
    amountEgp: roundFraction(numerator, denominator),
  });
  const at = steps.findIndex((step) => own <= step.size);
  if (at === -1) return priced(biggest.price * own, biggest.size);
  const next = steps[at] as (typeof steps)[number];
  const below = steps[at - 1];
  if (below === undefined || own === next.size || rule.priceMethod === "next_size_up") {
    return priced(next.price, 1n);
  }
  return priced(
    below.price * (next.size - own) + next.price * (own - below.size),
    next.size - below.size,
  );
}
