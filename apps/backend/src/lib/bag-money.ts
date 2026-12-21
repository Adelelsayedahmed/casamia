// The bag's money (feature 003, contracts/pricing.md "Amounts"): the backend works out every
// amount and the storefront only formats it (constitution I). Prices, fees and discounts are whole
// pounds, VAT included; the only amount worked out here with a fraction is the VAT line, rounded
// once with `roundFraction`. Every amount worked out here is checked again as a safe whole number,
// so a price too large for exact sums is refused, never rounded. Money code: 100% coverage
// (constitution V).
import { roundFraction } from "./money";

const VAT_PERCENT = 14n;

function pounds(value: number, what: string): number {
  if (Number.isInteger(value) && value > Number.MAX_SAFE_INTEGER) {
    throw new RangeError(`${what} is too large to work out exactly (got ${String(value)})`);
  }
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(
      `${what} must be a whole number of pounds, not negative (got ${String(value)})`,
    );
  }
  return value;
}

/** A line's total: unit price × quantity (amount 1). The quantity is a whole number 1–99. */
export function lineTotal(unitPrice: number, quantity: number): number {
  pounds(unitPrice, "The unit price");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    throw new RangeError(
      `The quantity must be a whole number from 1 to 99 (got ${String(quantity)})`,
    );
  }
  return pounds(unitPrice * quantity, "The line total");
}

/** The pieces (subtotal): the sum of the line totals (amount 2). */
export function pieces(lineTotals: readonly number[]): number {
  return lineTotals.reduce(
    (sum, total) => pounds(sum + pounds(total, "A line total"), "The pieces"),
    0,
  );
}

/**
 * The total: pieces − discount + delivery fee (amount 7). Before a governorate is chosen, or when
 * a free-delivery offer waives it, the fee is 0.
 */
export function bagTotal({
  pieces: subtotal,
  discount = 0,
  deliveryFee = 0,
}: {
  pieces: number;
  discount?: number;
  deliveryFee?: number;
}): number {
  pounds(subtotal, "The pieces");
  pounds(discount, "The discount");
  pounds(deliveryFee, "The delivery fee");
  if (discount > subtotal) {
    throw new RangeError(
      `The discount must not be more than the pieces (got ${String(discount)} off ${String(subtotal)})`,
    );
  }
  return pounds(subtotal - discount + deliveryFee, "The total");
}

/** The VAT line: round(total × 14 / 114), as "Includes EGP {vat} VAT (14%)" (amount 8). */
export function vatShown(total: number): number {
  pounds(total, "The total");
  return roundFraction(BigInt(total) * VAT_PERCENT, 100n + VAT_PERCENT);
}
