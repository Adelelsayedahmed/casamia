// Money arithmetic (contracts/pricing.md "Rounding", research R5 and R7). Prices are whole
// Egyptian pounds, VAT included. A price that is worked out is one fraction of whole numbers,
// rounded once to the nearest pound, half up, in BigInt: no floating point, so 40,791.50 always
// becomes 40,792 (SC-002). Money code: 100% coverage (constitution V).

type Whole = bigint | number;

function toBigInt(value: Whole, what: string): bigint {
  if (typeof value === "number" && !Number.isSafeInteger(value)) {
    throw new RangeError(`${what} must be a whole number (got ${String(value)})`);
  }
  return BigInt(value);
}

/**
 * `numerator / denominator` rounded to the nearest whole number, half up:
 * `floor((2n + d) / 2d)`. Both are whole numbers; the numerator is not negative and the
 * denominator is above zero.
 */
export function roundFraction(numerator: Whole, denominator: Whole): number {
  const n = toBigInt(numerator, "The numerator");
  const d = toBigInt(denominator, "The denominator");
  if (n < 0n) throw new RangeError(`The numerator must not be negative (got ${String(n)})`);
  if (d <= 0n) throw new RangeError(`The denominator must be above zero (got ${String(d)})`);
  // BigInt division of numbers that are not negative drops the remainder, so it is the floor.
  const rounded = (2n * n + d) / (2n * d);
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(`The result is too large (got ${String(rounded)})`);
  }
  return Number(rounded);
}

/** A sale price: `price × (100 − percent) ÷ 100`, rounded half up (D13). Percent: whole, 1–90. */
export function percentOff(priceEgp: number, percent: number): number {
  if (!Number.isSafeInteger(priceEgp) || priceEgp < 0) {
    throw new RangeError(`The price must be a whole number of pounds (got ${String(priceEgp)})`);
  }
  if (!Number.isInteger(percent) || percent < 1 || percent > 90) {
    throw new RangeError(
      `The percentage must be a whole number from 1 to 90 (got ${String(percent)})`,
    );
  }
  return roundFraction(BigInt(priceEgp) * BigInt(100 - percent), 100n);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/**
 * Every EGP amount with piasters in a request body that writes prices: a product, a variant, a
 * price list or a batch of them, nested `prices` included (research R5). A price is an object
 * with a numeric `amount`; its `currency_code`, when given, is EGP (a price updated by its id may
 * leave the currency out, and EGP is the store's only currency).
 */
export function piasterAmounts(body: unknown): number[] {
  if (Array.isArray(body)) return body.flatMap(piasterAmounts);
  if (!isRecord(body)) return [];
  const found: number[] = [];
  const currency = body.currency_code;
  const egp = currency === undefined || (typeof currency === "string" && /^egp$/i.test(currency));
  if (egp && typeof body.amount === "number" && !Number.isInteger(body.amount)) {
    found.push(body.amount);
  }
  for (const value of Object.values(body)) found.push(...piasterAmounts(value));
  return found;
}
